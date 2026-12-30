import { Stack } from "alchemy/Stack";
import * as Config from "effect/Config";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

/**
 * Per-site differences. Only values that genuinely differ between sites go
 * here; site-specific concerns such as WANs and device lists are managed in
 * the UniFi UI rather than in this repo.
 */
export interface Site {
	readonly name: string;
	/**
	 * Profiles allowed to deploy this site (Alchemy's `--profile`, naming a
	 * secretspec profile): one reaching its console directly, one through
	 * ui.com for when I'm elsewhere.
	 */
	readonly profiles: ReadonlyArray<string>;
	/** Whether the site has the Homelab network (only home has servers). */
	readonly homelab: boolean;
}

/** Sites by stage name. */
const sites: Record<string, Site> = {
	home: { name: "Home", profiles: ["home", "home-remote"], homelab: true },
	holiday: { name: "Holiday", profiles: ["holiday", "holiday-remote"], homelab: false },
};

export class UnknownSite extends Data.TaggedError("UnknownSite")<{ readonly stage: string }> {
	override get message() {
		return `No site is configured for stage "${this.stage}". Known sites: ${Object.keys(sites).join(", ")}.`;
	}
}

export class WrongConsole extends Data.TaggedError("WrongConsole")<{
	readonly stage: string;
	readonly site: Site;
	readonly profile: string | undefined;
}> {
	override get message() {
		const allowed = this.site.profiles.join(" or ");
		return this.profile === undefined
			? `No profile selected for stage "${this.stage}" (${this.site.name}). Use --profile ${allowed}.`
			: `Profile "${this.profile}" isn't for stage "${this.stage}" (${this.site.name}). Use --profile ${allowed}.`;
	}
}

/**
 * The stage Alchemy's state and profile commands evaluate the stack with,
 * only to find its state store and auth providers. Alchemy doesn't export it.
 * The stack has no site and no secrets at this stage.
 */
export const PLACEHOLDER_STAGE = "placeholder";

/**
 * The site for the current stage, after checking that the selected profile
 * belongs to it. The profile picks the secretspec profile holding a console's
 * credentials (`src/secrets.ts`), and those override any `UNIFI_*` in the
 * shell, so pairing a stage with another site's profile is the one way to
 * deploy this site's config onto the wrong network. Reads only the selected
 * profile's name; it doesn't contact the console.
 */
export const site = Effect.gen(function* () {
	const { stage } = yield* Stack;
	const current = sites[stage];
	if (current === undefined) return yield* Effect.die(new UnknownSite({ stage }));
	const profile = Option.getOrUndefined(yield* Config.option(Config.String("ALCHEMY_PROFILE")));
	if (profile === undefined || !current.profiles.includes(profile)) {
		return yield* Effect.die(new WrongConsole({ stage, site: current, profile }));
	}
	return current;
});
