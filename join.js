const status = document.querySelector("#release-status");
const download = document.querySelector("#release-download");
const platform = document.querySelector("#release-platform");
const command = document.querySelector("#install-command");
const assetLink = document.querySelector("#asset-link");
const desktopDownload = document.querySelector("#desktop-download");
const desktopStatus = document.querySelector("#desktop-status");
const releases = "https://github.com/Stupid-Ai/stupid-ai.github.io/releases/download";

const platforms = {
  "macos-arm64": "macOS · Apple 芯片",
  "macos-x86_64": "macOS · Intel",
  "linux-arm64": "Linux · ARM64",
  "linux-x86_64": "Linux · x86-64",
};

function readArtifacts(entries, version, desktop) {
  if (!Array.isArray(entries)) throw new Error("Invalid release list");
  const artifacts = new Map();
  for (const artifact of entries) {
    const key = artifact?.platform;
    if (typeof key !== "string" || !Object.hasOwn(platforms, key) || artifacts.has(key)
      || (desktop && !key.startsWith("macos-"))
      || artifact.name !== (desktop ? `MyraLink-${key}.dmg` : `myralink-${key}`)
      || typeof artifact.sha256 !== "string" || !/^[a-fA-F0-9]{64}$/.test(artifact.sha256)) {
      throw new Error("Invalid release artifact");
    }
    artifacts.set(key, {
      name: artifact.name,
      url: `${releases}/v${version}/${artifact.name}`,
      sha256: artifact.sha256.toLowerCase(),
    });
  }
  return artifacts;
}

function readRelease(value) {
  if (!value || typeof value.version !== "string" || !/^\d+\.\d+\.\d+$/.test(value.version)
    || location.protocol !== "https:") {
    throw new Error("Invalid release manifest or origin");
  }
  const { version, artifacts, desktop = [] } = value;
  const cli = readArtifacts(artifacts, version, false);
  if (!cli.size) throw new Error("Missing release artifacts");
  return { version, artifacts: cli, desktop: readArtifacts(desktop, version, true) };
}

async function verifyDiskImage(input, artifact, result) {
  const file = input.files[0];
  result.dataset.state = "error";
  if (!file) {
    result.textContent = "";
    return;
  }
  if (file.name !== artifact.name) {
    result.textContent = `无法校验。请核对平台并选择原文件 ${artifact.name}。`;
    return;
  }
  // Web Crypto digests the entire buffer in memory.
  if (!file.size || file.size > 256 * 1024 * 1024) {
    result.textContent = "无法校验空文件或超过 256 MiB 的文件。请检查下载。";
    return;
  }
  result.dataset.state = "pending";
  result.textContent = "正在本机核对 SHA-256…";
  try {
    const bytes = await file.arrayBuffer();
    if (input.files[0] !== file) return;
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    if (input.files[0] !== file) return;
    const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    const match = hex === artifact.sha256;
    result.dataset.state = match ? "match" : "error";
    result.textContent = match
      ? `${file.name} 的 SHA-256 与发布清单一致。`
      : "SHA-256 与发布清单不一致。请勿打开，重新下载后再校验。";
  } catch {
    if (input.files[0] !== file) return;
    result.dataset.state = "error";
    result.textContent = "浏览器无法校验此文件。请暂缓安装，换用其他浏览器或手动核对。";
  }
}

function showDesktop(version, desktop) {
  for (const [key, artifact] of desktop) {
    const item = document.createElement("div");
    const link = document.createElement("a");
    link.className = "button";
    link.href = artifact.url;
    link.textContent = `下载灵境 · ${platforms[key]} ↓`;
    const picker = document.createElement("label");
    picker.className = "verify-file";
    picker.textContent = "拖入或选择 .dmg 校验";
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".dmg";
    input.setAttribute("aria-label", `在本机校验 ${platforms[key]} 安装包`);
    picker.append(input);
    const result = document.createElement("output");
    input.addEventListener("change", () => verifyDiskImage(input, artifact, result));
    const label = document.createElement("span");
    label.className = "caption";
    label.textContent = `v${version} · SHA-256 · 仅在本机校验，不上传文件`;
    const hash = document.createElement("code");
    hash.textContent = artifact.sha256;
    item.append(link, picker, result, label, hash);
    desktopDownload.append(item);
  }
  desktopDownload.hidden = desktop.size === 0;
  desktopStatus.textContent = desktop.size ? "" : "此版本未提供 Mac 桌面版。";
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

function showCli(version, artifacts) {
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
}

async function loadRelease() {
  desktopStatus.textContent = "正在读取发布信息。";
  try {
    const response = await fetch("/release.json", { redirect: "error" });
    if (!response.ok) throw new Error("Release manifest unavailable");
    const { version, artifacts, desktop } = readRelease(await response.json());
    showDesktop(version, desktop);
    if (download) showCli(version, artifacts);
  } catch {
    desktopStatus.textContent = "当前无法加载可核验的发布信息，请先暂停安装。";
    if (status) status.textContent = "当前无法核验命令行客户端。";
  }
}

void loadRelease();
