use std::path::{Path, PathBuf};
use std::sync::OnceLock;

/// Каталог данных приложения, в котором ищется внешний `profanity.txt`.
static APP_DATA_DIR: OnceLock<PathBuf> = OnceLock::new();

/// Запоминает `app_data_dir`, чтобы `censor_for_discord` мог читать `profanity.txt`.
pub fn set_app_data_dir(dir: &Path) {
    let _ = APP_DATA_DIR.set(dir.to_path_buf());
}

/// Префиксы, которые могут стоять перед матерным корнем (заебал, нахуй, распиздяй…).
/// Отсортированы от длинных к коротким, чтобы `подъеб` не разбирался как `по` + `дъеб`.
const RU_PREFIXES: &[&str] = &[
    "пере", "недо", "пред", "про", "обо", "воз", "раз", "рас", "при", "под", "из", "ис", "за",
    "на", "по", "вы", "от", "до", "об", "вс", "ни", "пре", "с", "у", "о", "а",
];

/// Русские корни, с которых может начинаться слово или основа после приставки.
const RU_STEM_ROOTS: &[&str] = &[
    "хуй", "хуя", "хуе", "хуё", "хуи", "хую", "хуев", "пизд", "бляд", "блят", "сука", "суки",
    "суке", "суку", "сукой", "сукам", "суками", "суках", "сучк", "сучон", "сучь", "сучий",
    "сучар", "мудак", "мудач", "мудил", "мудац", "мудозвон", "мудоха", "долбоеб", "долбоёб",
    "говн", "говню", "говня", "дерьм", "жоп", "залуп", "пидор", "пидар", "педик", "гандон",
    "гондон", "мраз", "гнид", "шлюх", "шлюш", "проститут", "хуесос", "хуёсос", "минет", "порн",
    "сперм", "оргазм", "вагин", "пенис", "клитор", "эрекц", "инцест", "педофил", "дроч",
    "онанир", "бдсм", "чмош",
];

/// Однозначные составные корни, которые могут встречаться в середине слова.
const RU_CONTAINS_ROOTS: &[&str] = &[
    "долбоеб",
    "долбоёб",
    "хуесос",
    "хуёсос",
    "мудозвон",
    "говноед",
    "пиздобол",
    "мозгоеб",
    "мозгоёб",
];

/// Короткие слова, которые опасно искать как подстроку (рубля, бляха, сукно, хулиган…).
const RU_EXACT: &[&str] = &[
    "бля", "сук", "чмо", "манда", "манду", "мандой", "манде", "манды", "хули", "хуль", "ёпт",
    "ёп",
];

/// Английские корни, с которых начинается слово (fucking, shitty, bitches…).
const EN_STEM_ROOTS: &[&str] = &[
    "fuck",
    "shit",
    "bitch",
    "cunt",
    "whore",
    "pussy",
    "asshole",
    "bastard",
    "nigger",
    "nigga",
    "faggot",
    "porn",
    "blowjob",
    "handjob",
    "dildo",
    "hentai",
    "milf",
    "rape",
    "rapist",
    "pedophile",
    "onlyfans",
    // Популярные транслитерации русского мата.
    "blyat",
    "blyad",
    "blya",
    "suka",
    "cyka",
    "sucka",
    "pizd",
    "pizda",
    "pizdec",
    "huy",
    "huya",
    "xuy",
    "xui",
    "ebat",
    "yebat",
    "ebal",
    "mudak",
    "pidor",
    "gandon",
    "govno",
    "zalupa",
];

/// Составные английские корни, которые могут стоять в середине слова.
const EN_CONTAINS_ROOTS: &[&str] = &[
    "motherfuck",
    "bullshit",
    "cocksuck",
    "dickhead",
    "jackoff",
    "jerkoff",
    "cumshot",
    "gangbang",
    "creampie",
];

/// Английские слова, которые опасно искать как подстроку (cocktail, peacock, dickens…).
const EN_EXACT: &[&str] = &[
    "fag", "cock", "cocks", "dick", "dicks", "cum", "cums", "cumming", "clit", "clits",
    "clitoris", "tit", "tits", "titty", "titties", "boob", "boobs", "slut", "sluts", "whore",
    "whores", "semen", "sperm",
];

struct Dictionary {
    ru_stem: Vec<String>,
    ru_contains: Vec<String>,
    ru_exact: Vec<String>,
    en_stem: Vec<String>,
    en_contains: Vec<String>,
    en_exact: Vec<String>,
}

fn normalize_list(items: &[&str]) -> Vec<String> {
    items.iter().map(|item| normalize(item)).collect()
}

fn dictionary() -> &'static Dictionary {
    static DICT: OnceLock<Dictionary> = OnceLock::new();
    DICT.get_or_init(|| Dictionary {
        ru_stem: normalize_list(RU_STEM_ROOTS),
        ru_contains: normalize_list(RU_CONTAINS_ROOTS),
        ru_exact: normalize_list(RU_EXACT),
        en_stem: normalize_list(EN_STEM_ROOTS),
        en_contains: normalize_list(EN_CONTAINS_ROOTS),
        en_exact: normalize_list(EN_EXACT),
    })
}

/// Нижний регистр + замена похожих латинских букв на кириллицу.
fn normalize_char(c: char) -> char {
    let lower = c.to_lowercase().next().unwrap_or(c);
    match lower {
        'a' => 'а',
        'e' => 'е',
        'o' => 'о',
        'c' => 'с',
        'p' => 'р',
        'x' => 'х',
        'y' => 'у',
        _ => lower,
    }
}

fn normalize(text: &str) -> String {
    text.chars().map(normalize_char).collect()
}

fn strip_ru_prefix(token: &str) -> Option<&str> {
    for prefix in RU_PREFIXES {
        if let Some(rest) = token.strip_prefix(prefix) {
            let rest = rest.trim_start_matches(['ъ', 'ь']);
            if !rest.is_empty() {
                return Some(rest);
            }
        }
    }
    None
}

fn is_profane_token(token: &str, dict: &Dictionary, external: &[String]) -> bool {
    if token.is_empty() {
        return false;
    }

    // Русские точные слова и основы.
    if dict.ru_exact.iter().any(|word| token == word) {
        return true;
    }
    if dict.ru_stem.iter().any(|root| token.starts_with(root.as_str())) {
        return true;
    }

    // Корень «еб/ёб» и его формы с приставками: ебать, заебал, наёб, разъебать…
    if token.starts_with("еб") || token.starts_with("ёб") {
        return true;
    }
    if let Some(rest) = strip_ru_prefix(token) {
        if rest.starts_with("еб") || rest.starts_with("ёб") {
            return true;
        }
        if dict.ru_stem.iter().any(|root| rest.starts_with(root.as_str())) {
            return true;
        }
    }

    // Составные русские корни.
    if dict
        .ru_contains
        .iter()
        .any(|root| token.contains(root.as_str()))
    {
        return true;
    }

    // Английские корни.
    if dict.en_exact.iter().any(|word| token == word) {
        return true;
    }
    if dict
        .en_stem
        .iter()
        .any(|root| token.starts_with(root.as_str()))
    {
        return true;
    }
    if dict
        .en_contains
        .iter()
        .any(|root| token.contains(root.as_str()))
    {
        return true;
    }

    // Пользовательский profanity.txt: слово целиком или подстрока (для слов от 3 букв).
    for word in external {
        if token == word {
            return true;
        }
        if word.chars().count() >= 3 && token.contains(word.as_str()) {
            return true;
        }
    }

    false
}

fn is_vowel(c: char) -> bool {
    let lower = c.to_lowercase().next().unwrap_or(c);
    matches!(
        lower,
        'а' | 'е' | 'ё' | 'и' | 'о' | 'у' | 'ы' | 'э' | 'ю' | 'я' | 'a' | 'e' | 'i' | 'o' | 'u' | 'y'
    )
}

/// Маскирует внутренние гласные совпавшего слова: «блядь» → «бл#дь», «сука» → «с#ка».
fn mask_span(chars: &mut [char], start: usize, end: usize) {
    let len = end - start;
    if len == 0 {
        return;
    }
    if len == 1 {
        chars[start] = '#';
        return;
    }

    let mut masked = false;
    for idx in (start + 1)..(end - 1) {
        if is_vowel(chars[idx]) {
            chars[idx] = '#';
            masked = true;
        }
    }

    // Если внутренних гласных нет (например, «бля», «сук»), прячем средние буквы.
    if !masked {
        if len == 2 {
            chars[start] = '#';
            chars[end - 1] = '#';
        } else {
            for idx in (start + 1)..(end - 1) {
                chars[idx] = '#';
            }
        }
    }
}

fn load_external_words() -> Vec<String> {
    let Some(dir) = APP_DATA_DIR.get() else {
        return Vec::new();
    };
    let path = dir.join("profanity.txt");
    let Ok(contents) = std::fs::read_to_string(&path) else {
        return Vec::new();
    };

    contents
        .lines()
        .filter_map(|line| {
            let trimmed = line.trim();
            if trimmed.is_empty() || trimmed.starts_with('#') {
                return None;
            }
            let normalized = normalize(trimmed);
            if normalized.is_empty() {
                None
            } else {
                Some(normalized)
            }
        })
        .collect()
}

fn censor_with_external(text: &str, external: &[String]) -> String {
    let dict = dictionary();
    let chars: Vec<char> = text.chars().collect();
    let mut out = chars.clone();

    let mut i = 0;
    while i < chars.len() {
        if !chars[i].is_alphabetic() {
            i += 1;
            continue;
        }
        let start = i;
        while i < chars.len() && chars[i].is_alphabetic() {
            i += 1;
        }
        let token: String = chars[start..i].iter().map(|&c| normalize_char(c)).collect();
        if is_profane_token(&token, dict, external) {
            mask_span(&mut out, start, i);
        }
    }

    out.into_iter().collect()
}

/// Цензурирует нецензурную лексику для статуса Discord.
/// При `censor_enabled == false` возвращает исходный текст без изменений.
/// Интерфейс плеера не затрагивается — функция вызывается только в команде Discord.
pub fn censor_for_discord(text: &str, censor_enabled: bool) -> String {
    if !censor_enabled || text.is_empty() {
        return text.to_string();
    }
    let external = load_external_words();
    censor_with_external(text, &external)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn masks_inner_vowels_like_examples() {
        assert_eq!(
            censor_with_external("Блядь, сука!", &[]),
            "Бл#дь, с#ка!"
        );
    }

    #[test]
    fn handles_prefixed_and_lookalike_words() {
        assert_eq!(censor_with_external("нахуй заебал", &[]), "н#х#й з##б#л");
        assert_eq!(censor_with_external("cука", &[]), "c#ка");
        assert_eq!(censor_with_external("cyka", &[]), "c#ka");
        assert_eq!(censor_with_external("fuck this shit", &[]), "f#ck this sh#t");
    }

    #[test]
    fn does_not_touch_normal_words() {
        assert_eq!(
            censor_with_external("хлебать лебедь рубля бляха сукно", &[]),
            "хлебать лебедь рубля бляха сукно"
        );
    }

    #[test]
    fn respects_switch_and_external_dictionary() {
        assert_eq!(
            censor_for_discord("Блядь", false),
            "Блядь"
        );
        let external = vec![normalize("запрещёнка")];
        assert_eq!(
            censor_with_external("Запрещёнка и ещё", &external),
            "З#пр#щ#нка и ещё"
        );
    }
}
