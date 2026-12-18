# Seller identity and recovery

I store the P-256 signing key in IndexedDB with `extractable=false`. Exporting it as PKCS8 or JWK and wrapping it with another key fail. A structured clone preserves this property.

I create the encrypted recovery backup during enrollment without a blocking passphrase prompt. The recovery code is stored with the browser record until the seller explicitly chooses Back up seller account, which downloads the encrypted file and shows the code to save separately. Existing user-chosen backups still require their original passphrase. This local storage means origin compromise can obtain both encrypted recovery material and its code; encryption is not a second boundary against same-origin compromise. WebCrypto first generates a temporary exportable key pair, encrypts its PKCS8 bytes with an automatically generated random recovery code, then imports the durable signing key as non-extractable. The temporary byte buffer is cleared. JavaScript and the browser control garbage collection, so I cannot guarantee immediate erasure of all temporary copies inside the browser.

The backup uses PBKDF2-SHA256 with a random salt and 600000 iterations, followed by AES-256-GCM with a random IV. Its public key is authenticated as additional data. Import checks that the private and public keys match and that their hash matches the seller ID. Downloading a backup validates the passphrase and copies the encrypted bundle. It does not export the durable private key.

I migrate existing extractable keys while preserving the seller ID. Legacy encrypted backups are decrypted once and converted to the new format. The migrated stored key is non-extractable. Migration cannot revoke copies of an old key already stolen before the migration.

Malicious same-origin JavaScript can still ask a stored key to sign. It can also steal an encrypted backup and try passphrases offline. Non-extractability limits direct key export and does not eliminate XSS, compromised browser extensions, malware or weak-passphrase risks. The recovery passphrase is never sent to Carly's server.

Run `node --test scripts/seller-key.test.mjs` for export, wrap, tamper, wrong-passphrase, migration and signing-boundary tests. Run `node scripts/product-browser-check.mjs` against a local API for actual Chrome IndexedDB persistence and seller-form verification. Results are written to `fixtures/product_browser.json`.
