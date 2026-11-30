use crate::error::{AppError, AppResult};

pub fn normalize_email(raw: &str) -> AppResult<String> {
    let email = raw.trim().to_lowercase();
    let valid = email.len() <= 254
        && email.split_once('@').is_some_and(|(local, domain)| {
            !local.is_empty()
                && domain.contains('.')
                && !domain.starts_with('.')
                && !domain.ends_with('.')
                && !email.contains(char::is_whitespace)
        })
        && email.matches('@').count() == 1;
    if valid {
        Ok(email)
    } else {
        Err(AppError::Validation("email is not valid".into()))
    }
}

pub fn password(raw: &str) -> AppResult<()> {
    let len = raw.chars().count();
    if !(8..=128).contains(&len) {
        return Err(AppError::Validation(
            "password must be between 8 and 128 characters".into(),
        ));
    }
    Ok(())
}

/// Trims and checks the length (in characters) of a text field.
pub fn text(field: &str, raw: &str, min: usize, max: usize) -> AppResult<String> {
    let value = raw.trim().to_owned();
    let len = value.chars().count();
    if len < min || len > max {
        return Err(AppError::Validation(if min > 0 {
            format!("{field} must be between {min} and {max} characters")
        } else {
            format!("{field} must be at most {max} characters")
        }));
    }
    Ok(value)
}

pub fn one_of(field: &str, value: &str, allowed: &[&str]) -> AppResult<String> {
    if allowed.contains(&value) {
        Ok(value.to_owned())
    } else {
        Err(AppError::Validation(format!(
            "{field} must be one of: {}",
            allowed.join(", ")
        )))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn emails() {
        assert_eq!(
            normalize_email("  Ada@Example.COM ").unwrap(),
            "ada@example.com"
        );
        for bad in [
            "",
            "ada",
            "ada@",
            "@example.com",
            "ada@example",
            "a@b@c.com",
            "a b@c.com",
        ] {
            assert!(normalize_email(bad).is_err(), "{bad} should be rejected");
        }
    }

    #[test]
    fn text_lengths() {
        assert_eq!(text("name", "  hi  ", 1, 10).unwrap(), "hi");
        assert!(text("name", "   ", 1, 10).is_err());
        assert!(text("name", "0123456789x", 1, 10).is_err());
    }
}
