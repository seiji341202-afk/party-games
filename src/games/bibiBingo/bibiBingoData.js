export const BIBI_BINGO_CARD_SIZE = 5;
export const BIBI_BINGO_CENTER_INDEX = 12;
export const BIBI_BINGO_MIN_NUMBER = 1;
export const BIBI_BINGO_MAX_NUMBER = 99;
export const BIBI_BINGO_FREE_TEXT = 'FREE';

export const BIBI_BINGO_MIN_PLAYERS = 2;
export const BIBI_BINGO_MAX_PLAYERS = 10;

export const BIBI_BINGO_TOPIC_CHOICES = 4;
export const BIBI_BINGO_PERSONAL_TOPIC_CHOICES = 2;
export const BIBI_BINGO_COMMON_TOPIC_CHOICES = 2;

export const BIBI_BINGO_PHASES = {
  TOPIC_SELECT: 'topicSelect',
  NUMBER_INPUT: 'numberInput',
  NUMBER_RESULT: 'numberResult',
  FINAL: 'final',
};

export const bibiBingoCommonTopicTemplates = [
  { id: 'prefecture-count', title: '日本の都道府県の数', inputPlayer: 'auto', answer: 47 },
  { id: 'playing-card-count', title: 'ジョーカーを除いたトランプ1組の枚数', inputPlayer: 'auto', answer: 52 },
  { id: 'shogi-piece-count', title: '将棋で最初に盤上に並ぶ駒の総数', inputPlayer: 'auto', answer: 40 },
  { id: 'othello-square-count', title: 'オセロ盤のマスの数', inputPlayer: 'auto', answer: 64 },
  { id: 'chess-square-count', title: 'チェス盤のマスの数', inputPlayer: 'auto', answer: 64 },
  { id: 'mahjong-tile-count-last2', title: '麻雀牌の総数の下二桁', inputPlayer: 'auto', answer: 36 },
  { id: 'pokemon-gen1-count-last2', title: '初代ポケモン図鑑の登録数の下二桁', inputPlayer: 'auto', answer: 51 },
  { id: 'piano-white-key-count', title: '88鍵ピアノの白鍵の数', inputPlayer: 'auto', answer: 52 },
  { id: 'piano-black-key-count', title: '88鍵ピアノの黒鍵の数', inputPlayer: 'auto', answer: 36 },
  { id: 'qwerty-letter-count', title: 'QWERTY配列キーボードのアルファベットキー数', inputPlayer: 'auto', answer: 26 },
  { id: 'calendar-month-count', title: '1年の月の数', inputPlayer: 'auto', answer: 12 },
  { id: 'weekday-count', title: '1週間の日数', inputPlayer: 'auto', answer: 7 },
  { id: 'zodiac-count', title: '十二支の数', inputPlayer: 'auto', answer: 12 },
  { id: 'olympic-ring-count', title: 'オリンピックマークの輪の数', inputPlayer: 'auto', answer: 5 },
  { id: 'japan-post-code-digit', title: '日本の郵便番号の桁数', inputPlayer: 'auto', answer: 7 },
  { id: 'my-number-digit', title: 'マイナンバーの桁数', inputPlayer: 'auto', answer: 12 },
  { id: 'isbn13-digit', title: 'ISBN-13の桁数', inputPlayer: 'auto', answer: 13 },
  { id: 'mount-fuji-height-last2', title: '富士山の標高の下二桁', inputPlayer: 'auto', answer: 76 },
  { id: 'tokyo-skytree-height-last2', title: '東京スカイツリーの高さの下二桁', inputPlayer: 'auto', answer: 34 },
  { id: 'full-marathon-last2', title: 'フルマラソンの下二桁', inputPlayer: 'auto', answer: 95 },
  { id: 'element-count-last2', title: '元素の数の下二桁', inputPlayer: 'auto', answer: 18 },
  { id: 'ascii-count-last2', title: 'ASCIIコード表の文字数の下二桁', inputPlayer: 'auto', answer: 28 },
  { id: 'usb-pin-count', title: 'USB Type-A端子の端子数', inputPlayer: 'auto', answer: 4 },
  { id: 'dice-total-face', title: 'サイコロ6面の目の合計', inputPlayer: 'auto', answer: 21 },
  { id: 'coke350-height', title: 'コカ・コーラ350ml缶の高さ(mm)', inputPlayer: 'auto', answer: 122 },
  { id: 'coke500-height', title: 'コカ・コーラ500mlペットボトルの高さ(cm)', inputPlayer: 'auto', answer: 21 },
  { id: 'pringles-original-grams', title: 'プリングルズ(通常サイズ)の内容量(g)', inputPlayer: 'auto', answer: 105 },
  { id: 'cup-noodle-grams', title: 'カップヌードルの内容量(g)', inputPlayer: 'auto', answer: 78 },
  { id: 'black-thunder-grams', title: 'ブラックサンダー1本の内容量(g)', inputPlayer: 'auto', answer: 21 },
  { id: 'umaibo-price', title: 'うまい棒1本の価格(円)', inputPlayer: 'auto', answer: 15 },
  { id: 'pocky-count', title: 'ポッキー(極細を除く通常品)のおおよその本数', inputPlayer: 'auto', answer: 39 },
  { id: 'kitkat-mini-count', title: 'キットカットミニ(標準)の個数', inputPlayer: 'auto', answer: 11 },
  { id: 'tic-tac-count', title: 'フリスクネオ1ケースのおおよその粒数', inputPlayer: 'auto', answer: 35 },
  { id: 'tdl-attractions-last2', title: '東京ディズニーランドのアトラクション数の下二桁', inputPlayer: 'auto', answer: 43 },
  { id: 'tds-attractions-last2', title: '東京ディズニーシーのアトラクション数の下二桁', inputPlayer: 'auto', answer: 35 },
  { id: 'usj-attractions-last2', title: 'ユニバーサル・スタジオ・ジャパンのアトラクション数の下二桁', inputPlayer: 'auto', answer: 52 },
  { id: 'tdl-area-count', title: '東京ディズニーランドのテーマランド数', inputPlayer: 'auto', answer: 7 },
  { id: 'tds-port-count', title: '東京ディズニーシーのテーマポート数', inputPlayer: 'auto', answer: 8 },
  { id: 'pokemon-type-count', title: 'ポケモンのタイプ数', inputPlayer: 'auto', answer: 18 },
  { id: 'pokemon-ball-count-last2', title: 'ポケモンのボールの種類数の下二桁', inputPlayer: 'auto', answer: 27 },
  { id: 'pokemon-eevee-count', title: 'イーブイの進化先の数', inputPlayer: 'auto', answer: 8 },
  { id: 'pokemon-gen-count', title: 'ポケモンの世代数', inputPlayer: 'auto', answer: 9 },
  { id: 'mk8-course-count', title: 'マリオカート8デラックスのコース数', inputPlayer: 'auto', answer: 96 },
  { id: 'mk8-cup-count', title: 'マリオカート8デラックスのカップ数', inputPlayer: 'auto', answer: 24 },
  { id: 'mario-party-jamboree-board', title: 'スーパー マリオパーティ ジャンボリーのボード数', inputPlayer: 'auto', answer: 7 },
  { id: 'minecraft-stack', title: 'Minecraftで1スタックの最大数', inputPlayer: 'auto', answer: 64 },
  { id: 'minecraft-armor-piece', title: 'Minecraftの防具部位数', inputPlayer: 'auto', answer: 4 },
  { id: 'splatoon-match-time', title: 'スプラトゥーン3 ナワバリバトルの制限時間(分)', inputPlayer: 'auto', answer: 3 },
  { id: 'animal-crossing-fruit-count', title: 'あつまれ どうぶつの森の果物の種類数', inputPlayer: 'auto', answer: 6 },
  { id: 'go-board-square', title: '囲碁盤の交点数', inputPlayer: 'auto', answer: 361 },
  { id: 'lego-minifigure-height', title: 'レゴミニフィギュアの高さ(mm)', inputPlayer: 'auto', answer: 40 },
  { id: 'uno-card-count', title: 'UNOカードの総枚数', inputPlayer: 'auto', answer: 112 },
  { id: 'youtube-shorts-max', title: 'YouTube Shortsの最大動画時間(秒)', inputPlayer: 'auto', answer: 180 },
  { id: 'netflix-profile-max', title: 'Netflixで作成できるプロフィール数', inputPlayer: 'auto', answer: 5 },
  { id: 'mcd-nugget-sauce', title: 'チキンマックナゲット15ピースでもらえるソース個数', inputPlayer: 'auto', answer: 3 },
  { id: 'mcd-potato-l-gram', title: 'マックフライポテト(L)の内容量(g)', inputPlayer: 'auto', answer: 170 },
  { id: 'mcd-happyset-toy', title: 'ハッピーセット1シリーズのおもちゃ種類数', inputPlayer: 'auto', answer: 6 },
  { id: 'mcd-bigmac-layer', title: 'ビッグマックのバンズ枚数', inputPlayer: 'auto', answer: 3 },
  { id: 'starbucks-size-count', title: 'スターバックスのドリンクサイズ数', inputPlayer: 'auto', answer: 4 },
  { id: 'starbucks-syrup-count', title: 'スターバックスの定番シロップ種類数', inputPlayer: 'auto', answer: 5 },
  { id: 'starbucks-shot-max', title: 'スターバックスのエスプレッソショット1杯の量(ml)', inputPlayer: 'auto', answer: 30 },
  { id: 'seven-atm-hours', title: 'セブン銀行ATMの1日の利用可能時間(時間)', inputPlayer: 'auto', answer: 24 },
  { id: 'seven-coffee-size', title: 'セブンカフェの基本サイズ数', inputPlayer: 'auto', answer: 2 },
  { id: 'oden-item-count', title: 'コンビニおでんの定番具材数', inputPlayer: 'auto', answer: 10 },
  { id: 'monsterhunter-weapon', title: 'モンスターハンターの武器種数', inputPlayer: 'auto', answer: 14 },
  { id: 'smash-fighter-last2', title: 'スマブラSPのファイター数の下二桁', inputPlayer: 'auto', answer: 89 },
  { id: 'puyo-chain-voice', title: 'ぷよぷよで連鎖ボイスが変化する最大連鎖数', inputPlayer: 'auto', answer: 7 },
  { id: 'tetris-mino', title: 'テトリミノの種類数', inputPlayer: 'auto', answer: 7 },
  { id: 'momotetsu-station-last2', title: '桃太郎電鉄ワールドの物件駅数の下二桁', inputPlayer: 'auto', answer: 66 },
  { id: 'switch-color-count', title: 'Nintendo Switch Joy-Conの基本カラー数', inputPlayer: 'auto', answer: 8 },
  { id: 'switch-button-count-total', title: 'Nintendo Switch本体とJoy-Con左右のボタン総数', inputPlayer: 'auto', answer: 22 },
  { id: 'amiibo-type-count', title: 'amiiboシリーズ数の下二桁', inputPlayer: 'auto', answer: 19 },
  { id: 'pokemon-item-last2', title: 'ポケモンのどうぐ種類数の下二桁', inputPlayer: 'auto', answer: 50 },
  { id: 'pokemon-berry-count', title: 'ポケモンのきのみ種類数', inputPlayer: 'auto', answer: 64 },
  { id: 'pokemon-tm-last2', title: 'ポケモンSVのわざマシン種類数の下二桁', inputPlayer: 'auto', answer: 71 },
  { id: 'minecraft-biome-last2', title: 'Minecraftのバイオーム数の下二桁', inputPlayer: 'auto', answer: 64 },
  { id: 'minecraft-enchant-count', title: 'Minecraftのエンチャント種類数', inputPlayer: 'auto', answer: 41 },
  { id: 'minecraft-food-count', title: 'Minecraftの食べ物種類数の下二桁', inputPlayer: 'auto', answer: 40 },
  { id: 'joysound-score-max', title: 'JOYSOUNDの採点満点', inputPlayer: 'auto', answer: 100 },
  { id: 'dam-score-max', title: 'DAMの採点満点', inputPlayer: 'auto', answer: 100 },
  { id: 'karaoke-mic-count', title: '一般的なカラオケルームのマイク本数', inputPlayer: 'auto', answer: 2 },
  { id: 'youtube-playback-max', title: 'YouTubeの最大再生速度', inputPlayer: 'auto', answer: 2 },
  { id: 'instagram-photo-max', title: 'Instagramで1投稿に載せられる最大枚数', inputPlayer: 'auto', answer: 20 },
  { id: 'line-group-max-last2', title: 'LINEグループ最大人数の下二桁', inputPlayer: 'auto', answer: 99 },
  { id: 'oreo-cookie-count', title: 'オレオ(標準パック)の枚数', inputPlayer: 'auto', answer: 18 },
  { id: 'mentos-count', title: 'メントス1本の粒数', inputPlayer: 'auto', answer: 14 },
  { id: 'tic-tac-count', title: 'フリスク1ケースのおおよその粒数', inputPlayer: 'auto', answer: 50 },
  { id: 'ramune-count', title: '森永ラムネ1本のおおよその粒数', inputPlayer: 'auto', answer: 29 },
  { id: 'yakult-volume', title: 'ヤクルト1本の内容量(ml)', inputPlayer: 'auto', answer: 65 },
  { id: 'golf-hole-count', title: 'ゴルフ1ラウンドのホール数', inputPlayer: 'auto', answer: 18 },
  { id: 'baseball-ball-weight', title: '硬式野球ボールの重さ(g)', inputPlayer: 'auto', answer: 145 },
  { id: 'soccer-ball-size', title: 'サッカーボール(一般用)のサイズ番号', inputPlayer: 'auto', answer: 5 },
  { id: 'current-minute', title: '現在時刻の「分」', inputPlayer: 'turn' },
  { id: 'youtube-max-playback', title: 'YouTubeの最大再生速度', inputPlayer: 'auto', answer: 2 },
  { id: 'switch-storage', title: 'Nintendo Switch本体保存容量(GB)', inputPlayer: 'auto', answer: 32 },
  { id: 'ps5-storage-last2', title: 'PS5の内蔵SSD容量(GB)の下二桁', inputPlayer: 'auto', answer: 25 },
  { id: 'steam-refund-days', title: 'Steamで返金申請できる購入後日数', inputPlayer: 'auto', answer: 14 },
  { id: 'discord-upload-free', title: 'Discord無料版のアップロード上限(MB)', inputPlayer: 'auto', answer: 25 },
  { id: 'minecraft-stack', title: 'Minecraftで1スタックできる最大数', inputPlayer: 'auto', answer: 64 },
  { id: 'minecraft-world-height-last2', title: 'Minecraftの建築可能高さの下二桁', inputPlayer: 'auto', answer: 20 },
  { id: 'pokemon-type', title: 'ポケモンのタイプ数', inputPlayer: 'auto', answer: 18 },
  { id: 'pokemon-box-capacity', title: 'ポケモンSVで1ボックスに入る匹数', inputPlayer: 'auto', answer: 30 },
  { id: 'pokemon-box-count', title: 'ポケモンSVのボックス数', inputPlayer: 'auto', answer: 32 },
  { id: 'pokemon-party', title: 'ポケモンで手持ちに入れられる最大匹数', inputPlayer: 'auto', answer: 6 },
  { id: 'monsterhunter-weapon', title: 'モンスターハンターの武器種数', inputPlayer: 'auto', answer: 14 },
  { id: 'monsterhunter-item-pouch', title: 'モンハンのアイテムポーチ最大枠数', inputPlayer: 'auto', answer: 24 },
  { id: 'smash-fighter-last2', title: 'スマブラSPのファイター数の下二桁', inputPlayer: 'auto', answer: 89 },
  { id: 'mariokart-course', title: 'マリオカート8DXのコース数', inputPlayer: 'auto', answer: 96 },
  { id: 'mariokart-cup', title: 'マリオカート8DXのカップ数', inputPlayer: 'auto', answer: 24 },
  { id: 'tetris-piece', title: 'テトリミノの種類数', inputPlayer: 'auto', answer: 7 },
  { id: 'minecraft-enchant', title: 'Minecraftのエンチャント種類数', inputPlayer: 'auto', answer: 41 },
  { id: 'mcd-fries-l-last2', title: 'マックフライポテト(L)の内容量(g)の下二桁', inputPlayer: 'auto', answer: 70 },
  { id: 'yakult-volume', title: 'ヤクルト1本の内容量(ml)', inputPlayer: 'auto', answer: 65 },
  { id: 'redbull-volume-last2', title: 'レッドブル通常缶の内容量(ml)の下二桁', inputPlayer: 'auto', answer: 50 },
  { id: 'monster-energy-volume-last2', title: 'モンスターエナジー缶の内容量(ml)の下二桁', inputPlayer: 'auto', answer: 55 },
  { id: 'cocacola-volume-last2', title: 'コカ・コーラ500mlペットボトルの内容量(ml)の下二桁', inputPlayer: 'auto', answer: 0 },
  { id: 'cupnoodle-volume', title: 'カップヌードルの内容量(g)', inputPlayer: 'auto', answer: 78 },
  { id: 'blackthunder-weight', title: 'ブラックサンダー1本の内容量(g)', inputPlayer: 'auto', answer: 21 },
  { id: 'pocky-weight', title: 'ポッキー通常サイズの内容量(g)', inputPlayer: 'auto', answer: 73 },
  { id: 'lego-minifigure-height', title: 'レゴミニフィギュアの高さ(mm)', inputPlayer: 'auto', answer: 40 },
  { id: 'rubik-sticker', title: 'ルービックキューブのシール枚数', inputPlayer: 'auto', answer: 54 },
  { id: 'uno-card-last2', title: 'UNOカードの総枚数の下二桁', inputPlayer: 'auto', answer: 12 },
  { id: 'jenga-block', title: 'ジェンガの木製ブロック数', inputPlayer: 'auto', answer: 54 },
  { id: 'golf-hole', title: 'ゴルフ1ラウンドのホール数', inputPlayer: 'auto', answer: 18 },
  { id: 'bowling-max-last2', title: 'ボウリングの満点の下二桁', inputPlayer: 'auto', answer: 0 },
  { id: 'dart-max', title: 'ダーツ1投の最高得点', inputPlayer: 'auto', answer: 60 },
  { id: 'baseball-ball-weight-last2', title: '硬式野球ボールの重さ(g)の下二桁', inputPlayer: 'auto', answer: 45 },
  { id: 'soccer-ball-size', title: 'サッカーボール(一般用)のサイズ番号', inputPlayer: 'auto', answer: 5 },
  { id: 'instagram-photo-max', title: 'Instagramで1投稿に載せられる最大枚数', inputPlayer: 'auto', answer: 20 },
  { id: 'youtube-short-max-last2', title: 'YouTube Shorts最大時間(秒)の下二桁', inputPlayer: 'auto', answer: 80 },
  { id: 'line-message-unsend-last2', title: 'LINEで送信取消できる期間(日)の下二桁', inputPlayer: 'auto', answer: 65 },
  { id: 'amazon-prime-trial', title: 'Amazon Prime無料体験(日)', inputPlayer: 'auto', answer: 30 },
  { id: 'costco-membership-last2', title: 'コストコ個人会員年会費の下二桁', inputPlayer: 'auto', answer: 84 },
  { id: 'ikea-hotdog-price-last2', title: 'IKEAホットドッグの価格(円)の下二桁', inputPlayer: 'auto', answer: 0 },
  { id: 'shinkansen-max-speed-last2', title: '東海道新幹線営業最高速度(km/h)の下二桁', inputPlayer: 'auto', answer: 85 },
  { id: 'elevator-capacity', title: '一般的なエレベーター定員(人)', inputPlayer: 'auto', answer: 15 },
  { id: 'escalator-angle', title: 'エスカレーターの一般的な傾斜角(度)', inputPlayer: 'auto', answer: 30 },
];

export const bibiBingoPersonalTopicTemplates = [
  { id: 'battery', title: '{player}さんのスマホの残り充電％', inputPlayer: 'target' },
  { id: 'apps', title: '{player}さんのスマホに入っているアプリ数の下二桁', inputPlayer: 'target' },
  { id: 'photos', title: '{player}さんの写真枚数の下二桁', inputPlayer: 'target' },
  { id: 'videos', title: '{player}さんの動画本数の下二桁', inputPlayer: 'target' },
  { id: 'steps', title: '{player}さんの今日の歩数の下二桁', inputPlayer: 'target' },
  { id: 'alarm', title: '{player}さんの登録アラーム数', inputPlayer: 'target' },
  { id: 'calendar', title: '{player}さんの今日の予定数', inputPlayer: 'target' },
  { id: 'calendar-month', title: '{player}さんの今月の予定数の下二桁', inputPlayer: 'target' },
  { id: 'browser-tab', title: '{player}さんのブラウザのタブ数の下二桁', inputPlayer: 'target' },
  { id: 'contacts', title: '{player}さんの連絡先登録数の下二桁', inputPlayer: 'target' },
  { id: 'mail', title: '{player}さんの未読メール件数の下二桁', inputPlayer: 'target' },
  { id: 'memo', title: '{player}さんのメモ数の下二桁', inputPlayer: 'target' },
  { id: 'download', title: '{player}さんのダウンロードファイル数の下二桁', inputPlayer: 'target' },
  { id: 'playlist-top-song-count', title: '{player}さんの一番上のプレイリスト曲数の下二桁', inputPlayer: 'target' },
  { id: 'music-playlist-count', title: '{player}さんの音楽アプリに入っているプレイリスト数の下二桁', inputPlayer: 'target' },
  { id: 'playlist-total-song-count', title: '{player}さんのプレイリストの曲の総数の下二桁', inputPlayer: 'target' },
  { id: 'wallet-coin', title: '{player}さんの財布に入っている小銭の枚数', inputPlayer: 'target' },
  { id: 'wallet-receipt', title: '{player}さんの財布に入っているレシート枚数', inputPlayer: 'target' },
  { id: 'wallet-card', title: '{player}さんの財布に入っているカード枚数', inputPlayer: 'target' },
  { id: 'bag-item', title: '{player}さんのバッグの中に入っている物の数', inputPlayer: 'target' },
  { id: 'key-count', title: '{player}さんが今持っている鍵の本数', inputPlayer: 'target' },
  { id: 'screen-time', title: '{player}さんの昨日のスクリーンタイム(時間)', inputPlayer: 'target' },
  { id: 'screen-time-minute', title: '{player}さんの昨日のスクリーンタイム(分)の下二桁', inputPlayer: 'target' },
  { id: 'notification', title: '{player}さんの現在の通知件数の下二桁', inputPlayer: 'target' },
  { id: 'weather-temp', title: '{player}さんの現在地の気温', inputPlayer: 'target' },
  { id: 'home-icons', title: '{player}さんのホーム画面1ページ目のアプリ数', inputPlayer: 'target' },
  { id: 'recent-call', title: '{player}さんの発信・着信履歴件数の下二桁', inputPlayer: 'target' },
  { id: 'bookmark', title: '{player}さんのブラウザブックマーク数の下二桁', inputPlayer: 'target' },
  { id: 'music-download', title: '{player}さんのダウンロード済み楽曲数の下二桁', inputPlayer: 'target' },
  { id: 'wifi-history', title: '{player}さんの保存Wi-Fi数の下二桁', inputPlayer: 'target' },
  { id: 'bluetooth', title: '{player}さんのBluetooth登録機器数', inputPlayer: 'target' },
  { id: 'font-count', title: '{player}さんのスマホにインストールされているフォント数の下二桁', inputPlayer: 'target' },
  { id: 'accessory-clothes-count', title: '{player}さんの身につけているアクセサリーと衣類数', inputPlayer: 'target' },
  { id: 'birthday-day', title: '{player}さんの誕生日の日にち', inputPlayer: 'target' },
  { id: 'birthdate-digit-sum', title: '{player}さんの生年月日の各位の数字の和', inputPlayer: 'target' },
  { id: 'today-photo-first-date', title: '{player}さんの直近の写真の日にち', inputPlayer: 'target' },
  { id: 'lock-screen-notification', title: '{player}さんのロック画面の通知件数の下二桁', inputPlayer: 'target' },
  { id: 'app-folder-count', title: '{player}さんのホーム画面にあるフォルダ数', inputPlayer: 'target' },
  { id: 'watch-face-number', title: '{player}さんの時計アプリに登録されているアラーム時刻の「分」', inputPlayer: 'target' },
  { id: 'screenshot-count', title: '{player}さんのスクリーンショット枚数の下二桁', inputPlayer: 'target' },
  { id: 'camera-album-count', title: '{player}さんの写真アプリにあるアルバム数の下二桁', inputPlayer: 'target' },
  { id: 'shoes-size', title: '{player}さんの靴のサイズの整数部分', inputPlayer: 'target' },
  { id: 'today-wake-minute', title: '{player}さんが今日起きた時刻の「分」', inputPlayer: 'target' },
  { id: 'yesterday-sleep-hour', title: '{player}さんが昨日寝た時刻の「時」', inputPlayer: 'target' },
  { id: 'drink-count-today', title: '{player}さんが今日飲んだ飲み物の種類数', inputPlayer: 'target' },
  { id: 'pocket-item-count', title: '{player}さんのポケットに入っている物の数', inputPlayer: 'target' },
  { id: 'amazon-wishlist-count', title: '{player}さんのAmazonほしい物リストの商品数', inputPlayer: 'target' },
  { id: 'amazon-cart-count', title: '{player}さんのAmazonカート内の商品数', inputPlayer: 'target' },
  { id: 'paypay-balance-last2', title: '{player}さんのPayPay残高の下二桁', inputPlayer: 'target' },
  { id: 'paypay-point-last2', title: '{player}さんのPayPayポイント残高の下二桁', inputPlayer: 'target' },
  { id: 'suica-balance-last2', title: '{player}さんのSuica残高の下二桁', inputPlayer: 'target' },
  { id: 'running-app-count', title: '{player}さんの現在開いているアプリ数', inputPlayer: 'target' },
  { id: 'recent-app-count', title: '{player}さんの最近使ったアプリ一覧に表示されているアプリ数', inputPlayer: 'target' },

  { id: 'total-running-app-count', title: '全員が現在開いているアプリ数の合計', inputPlayer: 'turn' },
  { id: 'total-home-app-count', title: '全員のホーム画面1ページ目のアプリ数の合計', inputPlayer: 'turn' },
  { id: 'total-battery', title: '全員のスマホの残り充電％の合計の下二桁', inputPlayer: 'turn' },
  { id: 'total-wallet-card', title: '全員の財布に入っているカード枚数の合計', inputPlayer: 'turn' },
  { id: 'total-wallet-coin', title: '全員の財布の小銭枚数の合計', inputPlayer: 'turn' },
  { id: 'total-wallet-cash-last2', title: '全員の財布の現金額の合計の下二桁', inputPlayer: 'turn' },
  { id: 'total-key-count', title: '全員が持っている鍵の本数の合計', inputPlayer: 'turn' },
  { id: 'total-watch-count', title: '全員が身につけている腕時計の数の合計', inputPlayer: 'turn' },
  { id: 'total-accessory-count', title: '全員が身につけているアクセサリー数の合計', inputPlayer: 'turn' },
  { id: 'total-clothes-count', title: '全員が身につけている衣類数の合計', inputPlayer: 'turn' },
  { id: 'total-bag-item-count', title: '全員のバッグの中に入っている物の数の合計', inputPlayer: 'turn' },
  { id: 'total-pocket-item-count', title: '全員のポケットの中に入っている物の数の合計', inputPlayer: 'turn' },
  { id: 'total-photos-last2', title: '全員の写真枚数の合計の下二桁', inputPlayer: 'turn' },
  { id: 'total-videos-last2', title: '全員の動画本数の合計の下二桁', inputPlayer: 'turn' },
  { id: 'total-steps-last2', title: '全員の今日の歩数の合計の下二桁', inputPlayer: 'turn' },
  { id: 'total-playlist-count', title: '全員のプレイリスト数の合計', inputPlayer: 'turn' },
  { id: 'total-playlist-song-last2', title: '全員のプレイリストの曲数合計の下二桁', inputPlayer: 'turn' },
  { id: 'total-download-song-last2', title: '全員のダウンロード済み楽曲数の合計の下二桁', inputPlayer: 'turn' },
  { id: 'total-notification-last2', title: '全員の通知件数の合計の下二桁', inputPlayer: 'turn' },
  { id: 'total-browser-tab', title: '全員のブラウザタブ数の合計', inputPlayer: 'turn' },
  { id: 'total-mail-last2', title: '全員の未読メール件数の合計の下二桁', inputPlayer: 'turn' },
  { id: 'total-alarm-count', title: '全員の登録アラーム数の合計', inputPlayer: 'turn' },
  { id: 'total-calendar-today', title: '全員の今日の予定数の合計', inputPlayer: 'turn' },
  { id: 'total-app-count-last2', title: '全員のスマホに入っているアプリ数の合計の下二桁', inputPlayer: 'turn' },
  { id: 'total-amazon-wishlist', title: '全員のAmazonほしい物リスト数の合計', inputPlayer: 'turn' },
  { id: 'total-paypay-last2', title: '全員のPayPay残高の合計の下二桁', inputPlayer: 'turn' },
  { id: 'total-suica-last2', title: '全員のSuica残高の合計の下二桁', inputPlayer: 'turn' },
];

export function shuffle(array) {
  const arr = [...array];

  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }

  return arr;
}

export function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function generateBingoCard() {
  const numbers = shuffle(
    Array.from(
      { length: BIBI_BINGO_MAX_NUMBER },
      (_, i) => i + 1,
    ),
  ).slice(0, 24);

  const card = [];
  let index = 0;

  for (let i = 0; i < 25; i += 1) {
    if (i === BIBI_BINGO_CENTER_INDEX) {
      card.push({
        number: BIBI_BINGO_FREE_TEXT,
        opened: true,
        free: true,
      });
      continue;
    }

    card.push({
      number: numbers[index],
      opened: false,
      free: false,
    });

    index += 1;
  }

  return card;
}

export function openNumber(card, number) {
  return card.map((cell) => {
    if (cell.free) return cell;

    if (cell.number === number) {
      return {
        ...cell,
        opened: true,
      };
    }

    return cell;
  });
}

export function getOpenedCount(card) {
  return card.filter((cell) => cell.opened).length;
}

export function hasReach(card) {
  const lines = getBingoLines();

  return lines.some((line) => {
    const opened = line.filter((index) => card[index].opened).length;
    return opened === 4;
  });
}

export function hasBingo(card) {
  const lines = getBingoLines();

  return lines.some((line) =>
    line.every((index) => card[index].opened),
  );
}

export function getBingoLines() {
  return [
    [0, 1, 2, 3, 4],
    [5, 6, 7, 8, 9],
    [10, 11, 12, 13, 14],
    [15, 16, 17, 18, 19],
    [20, 21, 22, 23, 24],

    [0, 5, 10, 15, 20],
    [1, 6, 11, 16, 21],
    [2, 7, 12, 17, 22],
    [3, 8, 13, 18, 23],
    [4, 9, 14, 19, 24],

    [0, 6, 12, 18, 24],
    [4, 8, 12, 16, 20],
  ];
}

export function normalizeInputNumber(value) {
  let number = Number(value);

  if (Number.isNaN(number)) {
    return null;
  }

  if (number >= 100) {
    number %= 100;
  }

  if (number === 0) {
    number = 99;
  }

  if (number < 1) {
    number = 1;
  }

  if (number > 99) {
    number = 99;
  }

  return number;
}

function buildPersonalTopic(template, player) {
  return {
    ...template,
    targetPlayerId: player.id,
    targetPlayerName: player.name,
    title: template.title.replace('{player}', player.name),
  };
}

export function buildTopicChoices(players = []) {
  const topics = [];

  const commonTopics = shuffle(bibiBingoCommonTopicTemplates)
    .slice(0, BIBI_BINGO_COMMON_TOPIC_CHOICES);

  topics.push(...commonTopics);

  if (players.length > 0) {
    const personalTemplates = shuffle(bibiBingoPersonalTopicTemplates)
      .slice(0, BIBI_BINGO_PERSONAL_TOPIC_CHOICES);

    const shuffledPlayers = shuffle(players);

    personalTemplates.forEach((template, index) => {
      const player = shuffledPlayers[index % shuffledPlayers.length];
      topics.push(buildPersonalTopic(template, player));
    });
  } else {
    topics.push(
      ...shuffle(bibiBingoCommonTopicTemplates)
        .slice(
          BIBI_BINGO_COMMON_TOPIC_CHOICES,
          BIBI_BINGO_COMMON_TOPIC_CHOICES + BIBI_BINGO_PERSONAL_TOPIC_CHOICES,
        ),
    );
  }

  return shuffle(topics).slice(0, BIBI_BINGO_TOPIC_CHOICES);
}

export function getLeastOpenedPlayers(players) {
  if (!players.length) {
    return [];
  }

  const minOpenedCount = Math.min(
    ...players.map((player) => getOpenedCount(player.card)),
  );

  return players.filter(
    (player) => getOpenedCount(player.card) === minOpenedCount,
  );
}

export function getLeastOpenedPlayerIds(players) {
  return getLeastOpenedPlayers(players).map((player) => player.id);
}

export function getLeastOpenedPlayer(players) {
  return getLeastOpenedPlayers(players)[0] || null;
}

export function canCreateFreeTopic(players) {
  return getLeastOpenedPlayerIds(players);
}