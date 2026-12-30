# Secrets

Every run reads two kinds of secret from 1Password through [secretspec](https://secretspec.dev): the console's credentials, and the Wi-Fi SSIDs and passphrases (my SSIDs name the houses, so they're secret too). Everything else (network names, VLANs, subnets) is generic and lives in code. Nothing secret is stored on the machine, so a new one only needs 1Password set up.

## Profiles

`--profile` names a secretspec profile, one per site and way of reaching its console. `src/sites.ts` lists which belong to which site:

| Profile          | Site      | Reaches the console                                       |
| ---------------- | --------- | --------------------------------------------------------- |
| `home`           | `home`    | directly: its URL, pinned certificate and Network API key |
| `home-remote`    | `home`    | through ui.com: its console ID and my Site Manager key    |
| `holiday`        | `holiday` | directly                                                  |
| `holiday-remote` | `holiday` | through ui.com                                            |

There are no Alchemy profiles in `~/.alchemy/profiles`. Alchemy builds every `secrets` entry on a view where `ALCHEMY_PROFILE` is `--profile`, so `SecretSpecSecrets` (`src/secrets.ts`) resolves the secretspec profile with that name. The provider reads its `UNIFI_*` variables through the stack's configuration, and Alchemy uses those in place of a stored profile whenever they're all present. Each run logs that it's "using environment variables … instead of the profile": they came from secretspec, not the shell.

## 1Password

Everything is in my `Secrets` vault.

- **`home-network <site>`** (`home-network home`, `home-network holiday`): a Secure Note per site with its connection details and Wi-Fi.

    | Field                       | Secret                           | Profiles |
    | --------------------------- | -------------------------------- | -------- |
    | `console url`               | `UNIFI_URL`                      | direct   |
    | `cert fingerprint`          | `UNIFI_CERT_FINGERPRINT`         | direct   |
    | `console id`                | `UNIFI_CONSOLE_ID`               | ui.com   |
    | `main ssid`                 | `WIFI_MAIN_SSID`                 | both     |
    | `main passphrase`           | `WIFI_MAIN_PASSPHRASE`           | both     |
    | `iot ssid`                  | `WIFI_IOT_SSID`                  | both     |
    | `iot passphrase open`       | `WIFI_IOT_PASSPHRASE_OPEN`       | both     |
    | `iot passphrase restricted` | `WIFI_IOT_PASSPHRASE_RESTRICTED` | both     |

    The IoT SSID has a passphrase per IoT network: the one a device joins with puts it on IoT (Open) or IoT (Restricted).

- **API keys** (`UNIFI_API_KEY`), in the `credential` field of API Credential items I already had: each console's Network API key for the direct profiles, and one Site Manager key shared by both remote profiles. `secretspec.toml` refers to these by UUID, because their titles name the houses.

## How it's wired

- **`secretspec.toml`** declares every secret, with a description, in `[profiles.default]` or in the profiles that use it, and points each at its field (`ref = { item, field }`). Profiles only inherit from `default`, so a site's two profiles each list its Wi-Fi refs.
- **The account isn't in the repo.** The `op` provider falls back to `onepassword`, a user-global secretspec alias naming my account and the `Secrets` vault.
- **Values are cached in the macOS keychain for 8 hours** (the `keychain-cache` provider), so 1Password asks for Touch ID about once a day rather than on every run.
- **The shell can't redirect a run.** `alchemy.run.ts` lists the process environment _before_ `SecretSpecSecrets`, so the profile's `UNIFI_*` values override any left in the shell. (A stack with its own `secrets` list doesn't read `.env` at all.)
- **The pairing check:** `site` in `src/sites.ts` fails unless `--profile` is one of the stage's profiles, so `--stage home --profile holiday` stops before contacting a console.
- **State and profile commands** evaluate the stack with the stage `placeholder` (`PLACEHOLDER_STAGE` in `src/sites.ts`). It gets only the `console` scope, the `UNIFI_*` secrets, so `alchemy state ls --profile home` works and doesn't read the Wi-Fi.
- `src/wifi.ts` reads the Wi-Fi values with `Config` (passphrases as `Redacted`). If a secret can't be read, the run fails before the console is contacted.
- The passphrases end up in Alchemy state (on the console, see [README.md](README.md#state)), as any resource prop does.

## On a new machine

1. Install `secretspec` and the 1Password CLI (`op`), and turn on 1Password → Settings → Developer → **Integrate with 1Password CLI**. `op vault list` should list `Secrets`.
2. Add the alias, with the account's UUID from `op account list`:

    ```sh
    secretspec config global provider add onepassword "onepassword://<account uuid>@Secrets"
    ```

3. `secretspec check --profile home` (and the other three) checks every secret can be read, without printing it, and offers to set any that are missing in an existing item. It never creates the items.

## Changing a value

Edit the field in 1Password, then clear the cache for each profile that uses it (`secretspec cache clear --profile home`), or runs keep using the cached value for up to 8 hours.

- **A new secret** goes in `secretspec.toml`, with a description and a `ref` in each profile that needs it, and as a field in the items.
- **A regenerated console certificate** fails the pin. Put its new SHA-256 fingerprint in `cert fingerprint`: `openssl s_client -connect <console>:443 </dev/null | openssl x509 -noout -fingerprint -sha256`.
- **A new API key** replaces the `credential` field of its item.
