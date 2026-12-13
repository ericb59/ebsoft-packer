'use strict';
/**
 * Action rapide du Finder : clic droit sur des dossiers ou des zips →
 * « Croquer avec EBSoft Packer ». C'est un petit workflow Automator posé dans
 * ~/Library/Services, qui ouvre simplement les éléments choisis dans l'app.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');

const ACTION_NAMES = { fr: 'Croquer avec EBSoft Packer', en: 'Munch with EBSoft Packer' };
const ACTION_NAME = ACTION_NAMES.fr;
const BUNDLE_ID = 'fr.ebsoft.packer';

function servicesDir() {
  return path.join(os.homedir(), 'Library', 'Services');
}

function workflowPath(dir = servicesDir(), name = ACTION_NAME) {
  return path.join(dir, `${name}.workflow`);
}

const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const uuid = () => crypto.randomUUID().toUpperCase();

function infoPlist(actionName) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>NSServices</key>
	<array>
		<dict>
			<key>NSBackgroundColorName</key>
			<string>background</string>
			<key>NSIconName</key>
			<string>NSActionTemplate</string>
			<key>NSMenuItem</key>
			<dict>
				<key>default</key>
				<string>${xml(actionName)}</string>
			</dict>
			<key>NSMessage</key>
			<string>runWorkflowAsService</string>
			<key>NSRequiredContext</key>
			<dict>
				<key>NSApplicationIdentifier</key>
				<string>com.apple.finder</string>
			</dict>
			<key>NSSendFileTypes</key>
			<array>
				<string>public.folder</string>
				<string>public.zip-archive</string>
			</array>
		</dict>
	</array>
</dict>
</plist>
`;
}

function arg(i, name, def) {
  const value = typeof def === 'number' ? `<integer>${def}</integer>`
    : typeof def === 'boolean' ? (def ? '<true/>' : '<false/>')
      : `<string>${xml(def)}</string>`;
  return `
					<key>${i}</key>
					<dict>
						<key>default value</key>
						${value}
						<key>name</key>
						<string>${name}</string>
						<key>required</key>
						<string>0</string>
						<key>type</key>
						<string>0</string>
						<key>uuid</key>
						<string>${i}</string>
					</dict>`;
}

function documentWflow(command) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>AMApplicationBuild</key>
	<string>534</string>
	<key>AMApplicationVersion</key>
	<string>2.10</string>
	<key>AMDocumentVersion</key>
	<string>2</string>
	<key>actions</key>
	<array>
		<dict>
			<key>action</key>
			<dict>
				<key>AMAccepts</key>
				<dict>
					<key>Container</key>
					<string>List</string>
					<key>Optional</key>
					<true/>
					<key>Types</key>
					<array>
						<string>com.apple.cocoa.string</string>
					</array>
				</dict>
				<key>AMActionVersion</key>
				<string>2.0.3</string>
				<key>AMApplication</key>
				<array>
					<string>Automator</string>
				</array>
				<key>AMParameterProperties</key>
				<dict>
					<key>COMMAND_STRING</key>
					<dict/>
					<key>CheckedForUserDefaultShell</key>
					<dict/>
					<key>inputMethod</key>
					<dict/>
					<key>shell</key>
					<dict/>
					<key>source</key>
					<dict/>
				</dict>
				<key>AMProvides</key>
				<dict>
					<key>Container</key>
					<string>List</string>
					<key>Types</key>
					<array>
						<string>com.apple.cocoa.string</string>
					</array>
				</dict>
				<key>ActionBundlePath</key>
				<string>/System/Library/Automator/Run Shell Script.action</string>
				<key>ActionName</key>
				<string>Run Shell Script</string>
				<key>ActionParameters</key>
				<dict>
					<key>COMMAND_STRING</key>
					<string>${xml(command)}</string>
					<key>CheckedForUserDefaultShell</key>
					<true/>
					<key>inputMethod</key>
					<integer>1</integer>
					<key>shell</key>
					<string>/bin/zsh</string>
					<key>source</key>
					<string></string>
				</dict>
				<key>BundleIdentifier</key>
				<string>com.apple.RunShellScript</string>
				<key>CFBundleVersion</key>
				<string>2.0.3</string>
				<key>CanShowSelectedItemsWhenRun</key>
				<false/>
				<key>CanShowWhenRun</key>
				<true/>
				<key>Category</key>
				<array>
					<string>AMCategoryUtilities</string>
				</array>
				<key>Class Name</key>
				<string>RunShellScriptAction</string>
				<key>InputUUID</key>
				<string>${uuid()}</string>
				<key>Keywords</key>
				<array>
					<string>Shell</string>
					<string>Script</string>
				</array>
				<key>OutputUUID</key>
				<string>${uuid()}</string>
				<key>UUID</key>
				<string>${uuid()}</string>
				<key>UnlocalizedApplications</key>
				<array>
					<string>Automator</string>
				</array>
				<key>arguments</key>
				<dict>${arg(0, 'inputMethod', 0)}${arg(1, 'CheckedForUserDefaultShell', false)}${arg(2, 'source', '')}${arg(3, 'COMMAND_STRING', '')}${arg(4, 'shell', '/bin/sh')}
				</dict>
				<key>conversionLabel</key>
				<integer>0</integer>
				<key>isViewVisible</key>
				<integer>1</integer>
				<key>location</key>
				<string>309.000000:305.000000</string>
				<key>nibPath</key>
				<string>/System/Library/Automator/Run Shell Script.action/Contents/Resources/Base.lproj/main.nib</string>
			</dict>
			<key>isViewVisible</key>
			<integer>1</integer>
		</dict>
	</array>
	<key>connectors</key>
	<dict/>
	<key>workflowMetaData</key>
	<dict>
		<key>applicationBundleID</key>
		<string>com.apple.finder</string>
		<key>applicationBundleIDsByPath</key>
		<dict>
			<key>/System/Library/CoreServices/Finder.app</key>
			<string>com.apple.finder</string>
		</dict>
		<key>applicationPath</key>
		<string>/System/Library/CoreServices/Finder.app</string>
		<key>applicationPaths</key>
		<array>
			<string>/System/Library/CoreServices/Finder.app</string>
		</array>
		<key>inputTypeIdentifier</key>
		<string>com.apple.Automator.fileSystemObject</string>
		<key>outputTypeIdentifier</key>
		<string>com.apple.Automator.nothing</string>
		<key>presentationMode</key>
		<integer>15</integer>
		<key>processesInput</key>
		<false/>
		<key>serviceApplicationBundleID</key>
		<string>com.apple.finder</string>
		<key>serviceApplicationPath</key>
		<string>/System/Library/CoreServices/Finder.app</string>
		<key>serviceInputTypeIdentifier</key>
		<string>com.apple.Automator.fileSystemObject</string>
		<key>serviceOutputTypeIdentifier</key>
		<string>com.apple.Automator.nothing</string>
		<key>serviceProcessesInput</key>
		<false/>
		<key>systemImageName</key>
		<string>NSActionTemplate</string>
		<key>useAutomaticInputType</key>
		<false/>
		<key>workflowTypeIdentifier</key>
		<string>com.apple.Automator.servicesMenu</string>
	</dict>
</dict>
</plist>
`;
}

/** Commande lancée par le Finder : ouvre les éléments dans l'app. */
function defaultCommand(appPath) {
  const fallback = appPath ? ` || open -a '${appPath.replace(/'/g, "'\\''")}' "$@"` : '';
  return `open -b ${BUNDLE_ID} "$@"${fallback}`;
}

function refreshServices() {
  return new Promise((resolve) => {
    execFile('/System/Library/CoreServices/pbs', ['-update'], () => resolve());
  });
}

function isInstalled(dir) {
  return Object.values(ACTION_NAMES).some((n) => fs.existsSync(path.join(workflowPath(dir, n), 'Contents', 'document.wflow')));
}

function removeAll(dir) {
  for (const n of Object.values(ACTION_NAMES)) fs.rmSync(workflowPath(dir, n), { recursive: true, force: true });
}

async function install({ appPath = null, command = null, dir, lang = 'fr' } = {}) {
  const name = ACTION_NAMES[lang] || ACTION_NAMES.en;
  const wf = workflowPath(dir, name);
  const contents = path.join(wf, 'Contents');
  removeAll(dir);
  fs.mkdirSync(contents, { recursive: true });
  fs.writeFileSync(path.join(contents, 'Info.plist'), infoPlist(name));
  fs.writeFileSync(path.join(contents, 'document.wflow'), documentWflow(command || defaultCommand(appPath)));
  if (!dir) await refreshServices();
  return wf;
}

async function uninstall(dir) {
  removeAll(dir);
  if (!dir) await refreshServices();
}

module.exports = { ACTION_NAME, ACTION_NAMES, install, uninstall, isInstalled, workflowPath };
