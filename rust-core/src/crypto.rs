use sha2::{Digest, Sha256};

pub fn hash_cache_key(input: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(input.as_bytes());
    hex::encode(hasher.finalize())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sha256_produces_deterministic_hex() {
        let h1 = hash_cache_key("alok@itsalok.in");
        let h2 = hash_cache_key("alok@itsalok.in");
        assert_eq!(h1.len(), 64);
        assert_eq!(h1, h2);
    }
}
