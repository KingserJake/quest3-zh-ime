# Horizon 中文输入法 — Meta Quest 3 中文全拼输入法

本工程由 **Horizon Pinyin — Quest 3 中文输入法工作台** 生成，已同步你的磨砂玻璃透明度、键帽高度、模糊音规则与自定义词库。

## 方式一：推送到 GitHub 自动编译并发布到 Releases（推荐）

1. 在 GitHub 创建一个空仓库（例如 `quest3-chinese-ime`）。
2. 解压本压缩包，在目录中执行以下命令（将地址替换为你的仓库地址）：

```bash
bash push-to-github.sh https://github.com/KingserJake/quest3-zh-ime.git
```

3. 推送后 GitHub Actions 会自动编译 APK，并在约 2 分钟内自动创建 **Release `v1.0.0`**，直接将 `Horizon-v1.0.0-quest3.apk` 挂载到仓库的 **Releases** 页面供下载。

## 方式二：使用 Android Studio 本地编译

1. 使用 Android Studio（Ladybug 或更新版本）打开本目录。
2. 等待 Gradle Sync 完成，点击菜单 `Build -> Build Bundle(s) / APK(s) -> Build APK(s)`。
3. 在 `app/build/outputs/apk/debug/app-debug.apk` 获取安装包。

## Quest 3 侧载与启用命令（ADB）

确保 Quest 3 已开启开发者模式并通过数据线连接电脑：

```bash
# 1. 安装从 GitHub Release 下载的 APK
adb install -r Horizon-v1.0.0-quest3.apk

# 2. 启用输入法服务
adb shell ime enable com.horizonime.questpinyin/.QuestPinyinImeService

# 3. 设为系统默认输入法
adb shell ime set com.horizonime.questpinyin/.QuestPinyinImeService
```

如需恢复 Quest 3 原生系统键盘：

```bash
adb shell ime reset
```
