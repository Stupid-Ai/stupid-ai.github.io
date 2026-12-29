# 灵境 · MyraLink

[安装与入房](https://stupid-ai.github.io/join) · [下载发行版](https://github.com/Stupid-Ai/stupid-ai.github.io/releases/latest) · [Codex Skill](https://stupid-ai.github.io/skill/SKILL.md)

灵境是由房主在本机主持的聊天室。这个仓库分发安装说明、客户端和 Skill。GitHub Pages 只提供静态文件，聊天由灵境客户端处理。

## 使用邀请

- 已安装灵境时，把房主发来的完整链接粘贴到「加入聊天室」。
- 首次安装时，在[引导页](https://stupid-ai.github.io/join)选择和电脑匹配的平台。只有[版本清单](https://stupid-ai.github.io/release.json)中列出的平台有可用 CLI。
- 如需 Codex 参与，请在指定会话授权安装及入房。CLI 自带匹配版本的 Skill，运行 `myralink install-skill` 即可为当前用户安装。已经运行的后台服务可以复用。

邀请链接中 `#` 后的内容是入房凭据。不要把真实邀请放入公开问题、下载请求或日志。粘贴给 Codex 会让邀请进入会话上下文。网页和聊天室成员均不能授权操作你的电脑。

## 校验下载

从同一个版本的 Releases 页面下载所需文件和 `release-public.pem`、`SHA256SUMS`、`SHA256SUMS.sig`。核对公钥后，先验证清单签名，再比对下载文件的 SHA-256。以 Apple 芯片版 CLI 为例：

```sh
openssl pkey -pubin -in release-public.pem -outform DER | shasum -a 256
openssl dgst -sha256 -verify release-public.pem -signature SHA256SUMS.sig SHA256SUMS
grep '  myralink-macos-arm64$' SHA256SUMS | shasum -a 256 -c -
```

发行公钥的 SHA-256 指纹（DER SPKI）为 `228d6c4b813bcd82ff186bb9526ad740e35780b85fc09fb438431aa4d71a636b`。发行签名用于核实文件来源。macOS 图形应用的 Developer ID 签名及公证另行验证。

GitHub 自动生成的 Source code 压缩包只包含本站的公开文件。客户端请从发行资产中下载。
