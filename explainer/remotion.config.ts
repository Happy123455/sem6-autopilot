/**
 * Note: When using the Node.JS APIs, the config file
 * doesn't apply. Instead, pass options directly to the APIs.
 *
 * All configuration options: https://remotion.dev/docs/config
 */

import fs from "node:fs";
import { Config } from "@remotion/cli/config";

Config.setRspack(true);
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.setDefaultPremountInSeconds(2);

// The cloud container these videos were first made in ships its own headless Chromium.
// On a Mac (or anywhere that path doesn't exist) Remotion downloads and uses its own browser.
const CONTAINER_BROWSER = "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";
if (fs.existsSync(CONTAINER_BROWSER)) {
  Config.setBrowserExecutable(CONTAINER_BROWSER);
}
