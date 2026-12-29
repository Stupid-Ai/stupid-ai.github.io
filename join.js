const status = document.querySelector("#release-status");
const download = document.querySelector("#release-download");
const platform = document.querySelector("#release-platform");
const command = document.querySelector("#install-command");
const assetLink = document.querySelector("#asset-link");
const releases = "https://github.com/Stupid-Ai/stupid-ai.github.io/releases/download";

const platforms = {
  "macos-arm64": "macOS · Apple 芯片",
  "macos-x86_64": "macOS · Intel",
  "linux-arm64": "Linux · ARM64",
  "linux-x86_64": "Linux · x86-64",
};

function readRelease(value) {
  if (!value || typeof value.version !== "string"
    || !/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(value.version)
    || !Array.isArray(value.artifacts) || value.artifacts.length === 0
    || location.protocol !== "https:") {
    throw new Error("Invalid release manifest or origin");
  }

  const artifacts = new Map();
  for (const artifact of value.artifacts) {
    if (!artifact || typeof artifact.platform !== "string" || !Object.hasOwn(platforms, artifact.platform)
      || artifacts.has(artifact.platform) || artifact.name !== `myralink-${artifact.platform}`
      || typeof artifact.sha256 !== "string"
      || !/^[a-fA-F0-9]{64}$/.test(artifact.sha256)) {
      throw new Error("Invalid release artifact");
    }
    artifacts.set(artifact.platform, {
      url: `${releases}/v${value.version}/${artifact.name}`,
      sha256: artifact.sha256.toLowerCase(),
    });
  }
  return { version: value.version, artifacts };
}

function installCommand({ url, sha256 }) {
  return [
    "(",
    "  set -eu",
    '  dest="$HOME/.local/bin/myralink"',
    '  if [ -e "$dest" ] || [ -L "$dest" ]; then echo "已存在同名文件，请先核对版本。" >&2; exit 1; fi',
    '  mkdir -p "$HOME/.local/bin"',
    '  myralink_download="$(mktemp "$HOME/.local/bin/.myralink.XXXXXXXX")"',
    "  trap 'rm -f \"$myralink_download\"' EXIT",
    `  curl -q --fail --silent --show-error --location --proto '=https' --proto-redir '=https' --output "$myralink_download" '${url}'`,
    `  printf '%s  %s\\n' '${sha256}' "$myralink_download" | shasum -a 256 -c -`,
    '  chmod 0755 "$myralink_download"',
    '  ln "$myralink_download" "$dest"',
    '  "$dest" --version',
    ")",
  ].join("\n");
}

async function loadRelease() {
  status.textContent = "正在读取发布信息。";
  try {
    const response = await fetch("/release.json", { redirect: "error" });
    if (!response.ok) throw new Error("Release manifest unavailable");
    const { version, artifacts } = readRelease(await response.json());

    for (const key of artifacts.keys()) {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = platforms[key];
      platform.append(option);
    }
    const showCommand = () => {
      const artifact = artifacts.get(platform.value);
      assetLink.href = artifact.url;
      command.textContent = installCommand(artifact);
    };
    platform.addEventListener("change", showCommand);
    showCommand();
    status.textContent = `当前版本 v${version}。请选择与本机匹配的平台。`;
    download.hidden = false;
  } catch {
    status.textContent = "当前无法加载可核验的发布信息，请先暂停安装。";
  }
}

void loadRelease();
