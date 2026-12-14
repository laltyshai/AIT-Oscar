use unicode_normalization::UnicodeNormalization;

/// Kazakh and Russian Cyrillic letters as Latin, tuned so that typical spellings of the same name collapse.
fn latin(ch: char) -> Option<&'static str> {
    Some(match ch {
        'а' | 'ә' => "a",
        'б' => "b",
        'в' => "v",
        'г' | 'ғ' => "g",
        'д' => "d",
        'е' | 'ё' | 'э' => "e",
        'ж' => "zh",
        'з' => "z",
        'и' | 'й' | 'і' => "i",
        'к' | 'қ' => "k",
        'л' => "l",
        'м' => "m",
        'н' | 'ң' => "n",
        'о' | 'ө' => "o",
        'п' => "p",
        'р' => "r",
        'с' => "s",
        'т' => "t",
        'у' | 'ұ' | 'ү' => "u",
        'ф' => "f",
        'х' => "kh",
        'һ' => "h",
        'ц' => "ts",
        'ч' => "ch",
        'ш' | 'щ' => "sh",
        'ъ' | 'ь' => "",
        'ы' => "y",
        'ю' => "yu",
        'я' => "ya",
        _ => return None,
    })
}

fn is_vowel(ch: char) -> bool {
    matches!(ch, 'a' | 'e' | 'i' | 'o' | 'u')
}

/// Lowercase, transliterate, strip accents and punctuation, unify common Latin variants.
pub fn normalize(raw: &str) -> String {
    let mut latinised = String::new();
    for ch in raw.trim().to_lowercase().chars() {
        match latin(ch) {
            Some(text) => latinised.push_str(text),
            None => latinised.push(ch),
        }
    }

    let letters: String = latinised
        .nfd()
        .filter(|ch| ch.is_ascii_lowercase() || ch.is_whitespace() || *ch == '-')
        .collect();

    let words: Vec<String> = letters
        .split(|ch: char| ch.is_whitespace() || ch == '-')
        .filter(|word| !word.is_empty())
        .map(spell_word)
        .collect();

    words.join(" ").replace("kh", "h").replace('j', "zh").trim().to_owned()
}

fn spell_word(word: &str) -> String {
    let mut chars: Vec<char> = word.chars().collect();

    if chars.len() > 1 && chars[0] == 'y' && is_vowel(chars[1]) {
        chars.remove(0);
    }

    let mut out = String::new();
    let mut index = 0;

    while index < chars.len() {
        if is_vowel(chars[index]) && chars.get(index + 1) == Some(&'y') {
            out.push(chars[index]);
            out.push('i');
            index += 2;
        } else {
            out.push(chars[index]);
            index += 1;
        }
    }

    out
}

/// Trimmed, single spaces, the first letter of each part capitalised.
pub fn tidy(raw: &str) -> String {
    raw.split_whitespace()
        .map(|word| {
            let mut chars = word.chars();
            match chars.next() {
                Some(first) => first.to_uppercase().chain(chars).collect(),
                None => String::new(),
            }
        })
        .collect::<Vec<String>>()
        .join(" ")
}

/// The key that makes different spellings of one person equal.
pub fn person_key(first_name: &str, last_name: &str, year: Option<i32>) -> String {
    let year = year.map_or_else(|| "t".to_owned(), |year| year.to_string());

    format!("{}|{}|{}", normalize(first_name), normalize(last_name), year)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn spellings_of_one_name_collapse() {
        assert_eq!(normalize("  AIDANA  "), "aidana");
        assert_eq!(normalize("Айдана"), normalize("Aidana"));
        assert_eq!(normalize("Aydana"), normalize("Aidana"));
        assert_eq!(normalize("Ерлан"), normalize("Yerlan"));
        assert_eq!(normalize("Ахметова"), normalize("Akhmetova"));
        assert_eq!(normalize("Zhanna"), normalize("Жанна"));
    }

    #[test]
    fn display_names_are_tidied() {
        assert_eq!(tidy("  aidana   karimova "), "Aidana Karimova");
    }

    #[test]
    fn keys_differ_by_year_only() {
        assert_ne!(person_key("Aidana", "", Some(2)), person_key("Aidana", "", Some(3)));
        assert_eq!(person_key("Айдана", "", Some(2)), person_key("aidana", "", Some(2)));
    }
}
