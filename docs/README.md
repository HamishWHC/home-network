# home-network

Alchemy configuration for my two UniFi home networks. These docs describe what exists now.

The stack declares my networks, firewall zones and Wi-Fi ([network-structure.md](network-structure.md)). SSIDs and passphrases come from 1Password, read through secretspec ([secrets.md](secrets.md)).

## How it's organised

- `alchemy.run.ts` defines one stack, `HomeNetwork`, with `UnifiNetwork.providers()`, `UnifiNetwork.state()` and the selected profile's secrets. It composes `src/zones.ts`, `src/networks.ts` and `src/wifi.ts`.
- **Logical IDs are unique across the stack, not per resource type**, so the zones are `iot-zone` and `management-zone`.
- **Stage = physical site** (`home`, `holiday`). The same stack is deployed once per site, with state namespaced per stage, so the two networks never share state.
- **Profile = a way to reach that site's console.** Each site has two: `home` reaches the console directly, and `home-remote` goes through ui.com (likewise `holiday` and `holiday-remote`). A profile is a secretspec profile holding that console's credentials and the site's Wi-Fi secrets, all from 1Password, so there are no Alchemy profiles to set up ([secrets.md](secrets.md)). I use the direct profile when I'm on that network, and the remote one otherwise.

    ```sh
    pnpm alchemy plan   --stage home --profile home          # at home
    pnpm alchemy plan   --stage holiday --profile holiday-remote   # holiday house, from home
    ```

- **The stack checks the pairing.** Before anything else, `site` in `src/sites.ts` fails unless `--profile` is one of the stage's profiles. That catches `--stage home --profile holiday` (this site's config on the other network). The profile's credentials override any `UNIFI_*` in the shell, so the shell can't redirect a run either. The check doesn't contact the console.
- `src/sites.ts` otherwise holds only the values that differ between sites. See [network-structure.md](network-structure.md) for what's in scope.

## Connecting

`secretspec check --profile home` checks that a profile's secrets can be read, and `plan` checks the connection. Each of my consoles hosts one UniFi site (UniFi's "site" is a namespace within a console, unrelated to my physical sites), so the profiles don't set `UNIFI_SITE` and resources use the console's only site. The provider's [Setup](https://alchemy-unifi.hamishwhc.com/setup/) page describes the connection options; I use its environment variables (through secretspec) rather than Alchemy profiles.

## State

Each site's state lives on its own console, through `UnifiNetwork.state()`: a disabled firewall policy named `alchemy-state/HomeNetwork/<stage>`. So deploying needs nothing but the console, directly or through ui.com. The provider's [State on the console](https://alchemy-unifi.hamishwhc.com/state/state-on-the-console/) page describes it.

- **Every run locks the stage on the console**, `plan` included: it creates a traffic-matching list `alchemy-lock/HomeNetwork/<stage>` and deletes it when the run ends. Two runs of one site at once fail.
- **State commands need `--profile`** to find the console, e.g. `pnpm alchemy state ls --profile home`, because they take no `--stage`.
- **State contains the Wi-Fi passphrases**, readable by anyone who can read the console's firewall policies (who can read the passphrases anyway).
- **A factory reset wipes it.** Recover with a reviewed `plan --adopt`, then `deploy --adopt`.

## Provider dependency

`@alchemy-unifi/network` is on npm, but I develop this repo alongside it, so it's an **injected** `file:` dependency on a local checkout at `../alchemy-unifi` (`dependenciesMeta.injected`). pnpm hard-links the provider's built `dist/` into `node_modules` and resolves its `effect`/`alchemy` peers from this repo, so there's one instance of each.

Rebuilds break the hard links, so after any provider change run:

```sh
pnpm sync-provider   # build the provider, then pnpm install to re-link
```
