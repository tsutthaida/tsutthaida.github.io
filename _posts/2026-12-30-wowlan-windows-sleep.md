---
title: Wi-Fi接続のWindows PCを、スリープからWake on LANで起こす
description: 完全シャットダウンからは起きなかったが、S3スリープからはmagic packetで起きた。条件と設定を分けて記録する。
date: 2026-12-30
tags: [Windows, Wi-Fi, Wake on LAN, トラブルシューティング]
---

有線LANが使えない場所にある Windows PC を、別の端末から起こしたかった。
Wake on LAN は有線の話だと思っていたが、Wi-Fi でも Wake on Wireless LAN（WoWLAN）という形がある。

結論から書くと、今回の環境ではこうなった。

- 完全シャットダウン（S5）からは起きなかった
- スリープ（S3）からは magic packet で起きた
- 起動後は `powercfg /lastwake` で、Wi-Fi アダプタが解除元として確認できた

「Wi-Fi でも Wake on LAN ができるか」ではなく、「どの電源状態からなら起きるか」で分けるのが大事だった。

## 前提条件

今回確認した環境は次の通り。

- Windows 11
- Wi-Fi アダプタ: Intel Wireless-AC 9260
- 利用できるスリープ状態は S3 のみ
- 休止状態は無効
- モダンスタンバイなし
- magic packet は同じ LAN 内の別端末から送信

機種、BIOS/UEFI、ドライバ、アクセスポイントによって結果は変わる。
特にモダンスタンバイ機では電源まわりの挙動が違うため、この記事の手順をそのまま当てはめない方がよい。

## 失敗した方法: シャットダウンから起こす

最初に試したのは、完全シャットダウンした状態へ magic packet を送る方法だった。
UDP 9 番と 7 番へ複数回送ったが、PC は起きなかった。

理由は単純で、シャットダウン中の Wi-Fi アダプタはアクセスポイントに接続していない。
有線 LAN なら、電源が落ちていてもネットワークアダプタ側が待ち受けられる場合がある。
Wi-Fi では、接続そのものが切れているため、magic packet の配送経路がない。

少なくとも今回の環境では、S5 からの WoWLAN は期待できない。
シャットダウンしてしまったら、物理的な電源ボタンが要る。

## まず電源状態を確認する

設定を触る前に、PC がどのスリープ状態を使えるか確認する。

```powershell
powercfg /a
```

今回の環境では、利用できるのはスタンバイ（S3）だけだった。
休止状態は無効で、モダンスタンバイもなかった。

次に、Wi-Fi アダプタが「起こす側」として使えるか確認する。

```powershell
powercfg /devicequery wake_programmable
powercfg /devicequery wake_armed
```

`wake_programmable` は、Wake の設定を変更できるデバイスの一覧。
`wake_armed` は、現在スリープ解除を許可されているデバイスの一覧。

最初は Wi-Fi アダプタが `wake_programmable` には入っていたが、`wake_armed` には入っていなかった。
つまり、能力はあるが許可されていない状態だった。

## Wi-Fiアダプタにスリープ解除を許可する

管理者権限のターミナルで、デバイス名を正確に指定して許可する。

```powershell
powercfg /deviceenablewake "Intel(R) Wireless-AC 9260 160MHz"
```

デバイス名は環境で違う。
`wake_programmable` の出力に出た名前を、そのまま使う。

設定後、もう一度確認する。

```powershell
powercfg /devicequery wake_armed
```

ここに Wi-Fi アダプタが出れば、Windows 側の許可は通っている。

## デバイスマネージャー側も合わせる

デバイスマネージャーで Wi-Fi アダプタのプロパティを開き、電源管理と詳細設定を確認した。

電源管理:

- このデバイスで、コンピューターのスタンバイ状態を解除できるようにする: 有効
- Magic Packet でのみ、コンピューターのスタンバイ状態を解除できるようにする: 有効

詳細設定:

- Wake on Magic Packet: Enabled
- Wake on Pattern Match: Enabled

項目名はドライバや表示言語で変わる。
「Magic Packet でのみ」を有効にしておくと、通常の通信パターンで勝手に起きる事故を減らせる。

## スリープ運用に寄せる

S5 から起きない以上、運用は「シャットダウンしない」形になる。
使わないときは手動でスリープに入れ、自動スリープは保険として長めに置いた。

```powershell
powercfg /change standby-timeout-ac 180
```

これは AC 電源時に 180 分でスリープする設定。
短くしすぎると、断続的に使っている最中でも寝てしまい、そのたびに起こす往復が増える。

自動スリープを主役にせず、手動スリープを基本にして、忘れたときの保険として置くのが合っていた。

## magic packetを送る

同じ LAN 内の別端末から、対象 PC の Wi-Fi MAC アドレス宛てに magic packet を送る。

Linux 側で `wakeonlan` を使うなら、形はこうなる。

```bash
wakeonlan AA:BB:CC:DD:EE:FF
```

MAC アドレスは自分の PC のものに置き換える。
有線アダプタの MAC ではなく、Wi-Fi アダプタの MAC を使う点に注意する。

今回の環境では、スリープ中の PC へ送信してから約20秒で復帰した。
ping への応答が戻り、リモート接続もできるようになった。

## 起きた理由を確認する

復帰後、Windows 側で解除元を確認する。

```powershell
powercfg /lastwake
```

今回の環境では、解除元として Intel Wireless-AC 9260 が表示された。
「なんとなく起きた」ではなく、Wi-Fi アダプタ経由で起きたことを確認できる。

この確認を入れておくと、タイマーやマウス操作で起きた場合と切り分けられる。

## 注意点

- WoWLAN はアダプタだけで決まらない。BIOS/UEFI、ドライバ、OS、アクセスポイント側の条件が重なる
- magic packet は基本的に同じ LAN 内で送る。ルーター越え、ゲストネットワーク、クライアント分離がある環境では届かない場合がある
- モダンスタンバイ機では挙動が違う。電源管理タブの項目がグレーアウトすることもある
- スリープ運用はシャットダウンより電力を食う。常時起こせることと引き換えに、待機電力を受け入れる形になる
- magic packet 自体に強い認証はない。LAN 内から起こせること自体を、運用上の前提として理解しておく

## まとめ

Wi-Fi 接続の Windows PC でも、条件が合えばスリープから起こせる。
ただし、完全シャットダウンから起こせるわけではない。

今回の切り分けはこうだった。

1. S5 では Wi-Fi アダプタがアクセスポイントに接続していないため起きない
2. S3 なら、Wi-Fi アダプタにスリープ解除を許可することで起きる
3. 設定後は `wake_armed` と `lastwake` で、許可と実際の解除元を確認する

Wake on LAN を Wi-Fi で使うなら、まず電源状態を分ける。
そこを混ぜると、設定が合っているのか、そもそも起きない状態なのかが分からなくなる。

## 参考リンク

- [Enabling Wake-on-LAN - Intel](https://www.intel.com/content/www/us/en/support/articles/000059062.html)
