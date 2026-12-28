# Secrets

My SSIDs name the houses, so they're secret along with the Wi-Fi passphrases. Everything else (network names, VLANs, subnets) is generic and lives in code.

## How they're stored and read

- **1Password:** one item per site in my `Secrets` vault, named `home-network <stage>` (`home-network home`, `home-network holiday`). Each holds five fields:

    | Field                       | Secret                           |
    | --------------------------- | -------------------------------- |
    | `main ssid`                 | `WIFI_MAIN_SSID`                 |
    | `main passphrase`           | `WIFI_MAIN_PASSPHRASE`           |
    | `iot ssid`                  | `WIFI_IOT_SSID`                  |
    | `iot passphrase open`       | `WIFI_IOT_PASSPHRASE_OPEN`       |
    | `iot passphrase restricted` | `WIFI_IOT_PASSPHRASE_RESTRICTED` |

    The IoT SSID has a passphrase per IoT network: the one a device joins with puts it on IoT (Open) or IoT (Restricted).

- **`secretspec.toml`** declares the secrets. Its profiles are named after the stages, and each points every secret at its field of that site's item (`ref = { item, field }`).
- **The account isn't in the repo.** The `wifi` provider falls back to `onepassword`, a user-global secretspec alias naming my account and the `Secrets` vault.
- **Values are cached in the macOS keychain for 8 hours** (the `keychain-cache` provider), so 1Password asks for Touch ID about once a day rather than on every run.
- **`src/secrets.ts`** is an Alchemy secrets entry that resolves the stage's profile with the [secretspec Node SDK](https://secretspec.dev/sdk/nodejs/). `src/wifi.ts` reads the values with `Config` (passphrases as `Redacted`). Alchemy's state and profile commands evaluate the stack with the stage `placeholder`, which gets no secrets (`PLACEHOLDER_STAGE` in `src/sites.ts`). If a secret can't be read, the run fails before the console is contacted.
- The passphrases end up in Alchemy state (on the console, see [README.md](README.md#state)), as any resource prop does.

## On a new machine

1. Install `secretspec` and the 1Password CLI (`op`), and turn on 1Password → Settings → Developer → **Integrate with 1Password CLI**. `op vault list` should list `Secrets`.
2. Add the alias, with the account's UUID from `op account list`:

    ```sh
    secretspec config global provider add onepassword "onepassword://<account uuid>@Secrets"
    ```

3. `secretspec check --profile home` (and `holiday`) checks every secret can be read, without printing it, and offers to set any that are missing in an existing item. It never creates the items.

## Changing a value

Edit the field in 1Password, then run `secretspec cache clear`, or runs keep using the cached value for up to 8 hours. A new secret goes in `secretspec.toml` (in `[profiles.default]` with a description, and in each stage's profile with its `ref`), and as a field in both items.
