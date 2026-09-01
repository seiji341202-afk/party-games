import { useEffect, useMemo, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameSessionBoundary } from './components/GameSessionContext';
import { OnlineHome } from './online/OnlineHome';
import { SwasantTroisGame } from './games/swasantTrois/SwasantTroisGame';
import { ColorDetoxGame } from './games/colorDetox/ColorDetoxGame';
import { HiddenCardTrialGame } from './games/hiddenCardTrial/HiddenCardTrialGame';
import { BluffmanPokerGame } from './games/bluffmanPoker/BluffmanPokerGame';
import { JyojakuMemoryGame } from './games/jyojakuMemory/JyojakuMemoryGame';
import { ProvidenceGame } from './games/providence/ProvidenceGame';
import { FrontlineSevenGame } from './games/frontlineSeven/FrontlineSevenGame';
import { NumberCrossGame } from './games/numberCross/NumberCrossGame';
import { OpenLegionGame } from './games/openLegion/OpenLegionGame';
import { AlterLineGame } from './games/alterLine/AlterLineGame';
import { SmartWerewolfGame } from './games/smartWerewolf/SmartWerewolfGame';
import { InstabileTowerGame } from './games/instabileTower/InstabileTowerGame';
import { KansouGoiGame } from './games/kansouGoi/KansouGoiGame';
import { PixelFarmGame } from './games/pixelFarm/PixelFarmGame';
import { RankingDraftGame } from './games/rankingDraft/RankingDraftGame';
import { MajorityJackGame } from './games/majorityJack/MajorityJackGame';
import { AverageEscapeGame } from './games/averageEscape/AverageEscapeGame';
import { CommonSenseEscapeGame } from './games/commonSenseEscape/CommonSenseEscapeGame';
import { MatchingPairtrisGame } from './games/matchingPairtris/MatchingPairtrisGame';
import { StoneBridgeGame } from './games/stoneBridge/StoneBridgeGame';
import { NiceAuctionGame } from './games/niceAuction/NiceAuctionGame';
import { ShittakaKingGame } from './games/shittakaKing/ShittakaKingGame';
import { BudgetMeetingGame } from './games/budgetMeeting/BudgetMeetingGame';
import { FightenGame } from './games/fighten/FightenGame';
import { Home } from './Home';

const swasantTroisRules = [
  '嘘をつきながらギリギリを攻める心理ゲームです。',
  '数字はAを1、J・Q・Kを10として扱います。',
  '手番の人は山札から1枚引き、自分だけカードを確認します。',
  '引いたカードの数字を宣言します。ただし、宣言する数字は本当でも嘘でも構いません。',
  '宣言した数字と合計は画面上に表示されますが、実際に引いたカードの数値は裏で合計されます。',
  '実際の合計が上限値を超えたプレイヤーは敗者になります。',
  '危ないと思ったら「次のカードで超えると予想する」を選択できます。',
  '予想したプレイヤーはその後カードを引かず、次の手番のプレイヤーが上限を超えれば予想成功となり、そのプレイヤーが1位になります。',
  '次の手番のプレイヤーが上限を超えなかった場合、予想は失敗となり、予想したプレイヤーはリタイア扱いになります。',
  '敗者が出た場合は、敗者の次の手番のプレイヤーから順に順位が決定します。'
];

const colorDetoxRules = [
  '画面に表示されたお題を見て、素早く発声し、反射神経を競うゲームです。',
  '表示される色とお題の文字色はランダムに変わります。',
  'お題が「文字」の場合は、表示されている文字そのものを答えます。',
  'お題が「色」の場合は、表示されている文字の色を答えます。',
  '一番早く正解したプレイヤーが1点を獲得します。',
  '得点の変動はプレイヤー同士で判定し、手動で入力します。',
  '7点に到達したプレイヤーが出たら決着です。',
];

const hiddenCardTrialRules = [
  '自分のカードについて証言し、ブラフや推理をするゲームです。',
  'プレイヤーは嘘を言っても、本当のことを言っても構いません。',
  '各プレイヤーは最初に信頼点を5点持ちます。',
  '信頼点が0になったプレイヤーが出た時点でゲーム終了です。残ったプレイヤーの中で、最も信頼点が高いプレイヤーが勝利します。',
  '各ラウンドで各プレイヤーに手札5枚が配られ、1枚を選んで場に出します。',
  '出したカードについて、必ず証言を1つしなければなりません。',
  '全員の証言後、各プレイヤーは1人1回だけ「異議あり」を出せます。',
  '異議を出されたカードは公開され、その証言が本当か嘘かを判定します。',
  '異議が正しかった場合、証言者は-2点、異議者は+1点です。',
  '異議が間違っていた場合、証言者は+1点、異議者は-1点です。',
  '誰からも異議を出されなかった場合、証言の危険度に応じてボーナス点が入ります。',
  '最後まで脱落せずに残ったプレイヤーが勝利です。',
];

const bluffmanPokerRules = [
  '各プレイヤーにカードを1枚ずつ配ります。',
  '自分のカードだけを確認してください。',
  'カードの数字が大きい人がラウンドの勝者になります。',
  'ただし、JOKERは絵札より強く、JOKERとAが同じ場にある場合は特別にAが勝者になります。',
  '発言は嘘をついても構いません。',
  '1ラウンドに2回までカードをチェンジでき、ゲームから降りることもできます。',
  '勝者は+1点、敗者は-1点、降りた人は得点変動なしです。',
  '先に3点に到達したプレイヤーが勝利です。',
];

const jyojakuMemoryRules = [
  '裏向きカードの問題文を読み、同じ答えのカードを探すクイズ神経衰弱です。',
  'ゲーム開始時に難易度「易・凡・難」を選択します。',
  '選んだ難易度の問題からランダムに27組（54枚）が作られます。',
  'カードをタップすると、まず問題文だけが表示されます。',
  '「めくる」を選ぶと答えが公開され、「やめる」を選ぶとそのまま裏向きに戻ります。',
  '同じターンでめくった2枚の答えが一致すれば、そのペアを獲得して1点です。',
  'ペアを獲得すると追加で挑戦できます。連続挑戦は最大2回までです。',
  '「やめる」を選んだ場合も手番は終了します。',
  '全27ペアが獲得された時点でゲーム終了です。',
  '最も多くペアを獲得したプレイヤーが勝利です。',
];

const providenceRules = [
  '各プレイヤーは手札から1枚を選び、全員で一斉公開します。',
  'ラウンドごとに勝利条件が変化します。',
  '同じ数字を複数人が出した場合、条件に合っていても相殺されます。',
  '勝利すると、条件ごとの得点を獲得します。',
  '各プレイヤーの初期手札は7枚で、使ったカードは戻りません。',
  '全7ラウンド終了時に、最も得点の高いプレイヤーが勝利します。',
];

const frontlineSevenRules = [
  '各プレイヤーはライフ7からスタートします。',
  '毎ターン、手札から1枚を選び、同時に公開します。',
  'トランプにはスートごとに4役割があり、相性は「♥攻撃 → ♦突破 → ♠防御 → ♣反撃 → ♥攻撃」の関係です。',
  '一部の組み合わせでは相性ではなく数字勝負になります。',
  '勝利したカードの種類によって、それぞれの効果が発動します。',
  '♥攻撃：相手にダメージを与えます。',
  '♣反撃：数字に応じて、相手にダメージや次ターンの効果量減少を与えます。',
  '♠防御：自分にシールドを付与し、受けるダメージを軽減します。',
  '♦突破：相手のシールドを破壊し、余剰分があれば追加効果が発生します。',
  '相手のライフを0にしたプレイヤーが勝者です。',
];

const numberCrossRules = [
  '5×5の盤面に数字チップを置き、数字と色の2種類の勝利条件を狙う対戦ゲームです。',
  '2人対戦のほか、1人でCPUと対戦することもできます。',
  '各プレイヤーは1〜9の数字チップをそれぞれ2枚ずつ、合計18枚持ってスタートします。',
  '自分のターンでは「手元のチップを置く」か「盤面上の自分のチップを動かす」のどちらか1回を行います。',
  'チップは空いているマス、または置くチップより小さい数字の上に重ねて置けます。',
  '重なったチップは一番上だけが有効となり、下のチップは動かしたりライン判定に使用したりできません。',
  '盤面中央には「固定」、その上下左右には「増幅」、中央の斜め4マスには「横＋縦－」の特殊マスがあります。',
  '横＋縦－マスにチップを置くと、同じ横列の一番上の数字が＋1、同じ縦列の一番上の数字が－1されます。',
  '増幅マスにチップを置くと、同じ横列の一番上の数字が＋2、同じ縦列の一番上の数字が－2されます。',
  '固定マスに置かれているチップは、特殊マスによる数字変化を受けません。',
  '数字は1〜9で循環し、9に＋1すると1、1に－1すると9になります。',
  '盤面上の自分のチップは、一番上に見えているものだけ別のマスへ移動できます。',
  'チップを特殊マスへ移動した場合も、その特殊マスの効果が発動します。',
  '縦・横・斜めの5マスすべてが埋まり、一番上の数字の合計がそのラインの目標値と一致すると「通電勝利」です。',
  '通電勝利ではチップの色は関係なく、相手のチップがラインに含まれていても勝利できます。',
  '縦・横・斜めの5マスすべての一番上を自分の色にすると「色ライン勝利」です。',
  '各ラインには18〜32の範囲で目標値が設定されます。',
  '先に「通電勝利」または「色ライン勝利」を成立させたプレイヤーの勝利です。',
];

const openLegionRules = [
  '5×5盤面でトランプを兵士として召喚・前進させる2人用ゲームです。',
  '各プレイヤーは初期手札6枚でスタートします。',
  '先攻1ターン目のみ、ドローなし・最大2アクションです。',
  '後攻1ターン目以降は、ターン開始時に手札が6枚になるようにドローし、最大3アクション行います。',
  'アクションは「召喚」と「前進」の2種類です。',
  '召喚は自分に一番近い5マスにのみ行えます。',
  '召喚したカードは、そのターン前進できません。',
  '召喚済みのカードは、同じターンに最大2回まで前進できます。',
  '1〜3の数字カードは、前だけでなく斜め前にも進めます。',
  '前進先に敵カードがある場合は戦闘になります。',
  '戦闘はまずスート相性「♥ > ♦ > ♠ > ♣ > ♥」で判定します。',
  '相性がない場合は数字勝負になり、数字が大きいカードが勝ちます。',
  '数字も同じ場合は相打ちとなり、両方のカードを捨て札にします。',
  '自分のターン終了時、相手召喚枠5マスのうち2マス以上を自分のカードで占領していれば勝利です。',
];

const alterLineRules = [
  'トランプを自分専用の3×3盤面に配置し、縦・横・斜めのラインで役を作って得点を競うゲームです。',
  '2人用では、各プレイヤーが自分の3×3盤面を持ち、毎ターン中央に公開される2枚のカードを分け合って配置します。',
  '最初のターンのみ、後攻プレイヤーが中央の2枚から1枚を選び、先攻プレイヤーに渡します。',
  '次ターン以降は、先に選ぶプレイヤーが2枚のうち1枚を選び、残った1枚を相手が配置します。',
  'カードを置いたあと、自分の盤面の縦・横・斜め8ラインで役を判定します。',
  '連番は5点、同数字は8点、同スートは4点、赤黒交互は2点です。',
  '1つのラインで複数役が成立した場合は、すべて得点します。',
  '1枚の配置で複数ラインが成立した場合も、すべて得点します。',
  '一度得点したラインの同じ役は、盤面リセットまで再得点しません。',
  '盤面がすべて埋まった場合、得点は保持したまま盤面だけリセットします。',
  '2人用では、先に30点に到達したプレイヤーが勝利です。',
  '1人用では、60秒以内にいくつもの3×3盤面で高得点を目指します。',
  'UIはスマホ1台を上下から挟んで遊ぶ対面型です。',
  'プレイヤー2側の盤面・スコア・UIは上下反転表示します。',
];

const smartWerewolfRules = [
  'クイズの正誤によって少数派を決める正体隠匿ゲームです。',
  '各プレイヤーはスマホを順番に回し、答えを入力して回答します。',
  '回答時間は20秒です。',
  '正解・不正解のうち、人数が少ない側が少数派になります。',
  '少数派が1人または2人なら、そのプレイヤーが人狼側です。',
  '少数派が3人以上になった場合は無効試合となり、新しい問題でやり直します。',
  '話し合い時間は3分です。',
  '話し合いの後、多数派は人狼だと思うプレイヤーに投票します。',
  '少数派全員を当てられたら多数派の勝利です。',
  '最後まで正体を隠し切れば少数派の勝利です。',
];

const instabileTowerRules = [
  'さまざまな形・重さのブロックを順番に落として積み上げる、1〜2人用の物理演算タワーゲームです。',
  'ブロックは重力で落下し、ぶつかり、傾き、滑りながら実際に積み重なります。',
  '1人用では、崩れるまでにどれだけ高く積めるかを競います。',
  '2人用では、交互にブロックを置き、タワーを崩したプレイヤーが負けです。',
  'ブロックは左右移動・回転・落下を操作できます。',
  'ブロックの種類は、軽量・木箱・鉄・丸の4種類です。',
  '軽量は安全、木箱は標準、鉄は重く、丸は転がりやすい危険ブロックです。',
  '10個目以降は鉄や丸などの危険ブロックが出やすくなります。',
  '20個前後で崩れやすくなるバランスを目指します。',
  'ブロックを落としたあと、数秒間タワーの安定を待ちます。',
  'ブロックが画面外や土台より下に落ちた場合、崩壊扱いになります。',
  '1人用のスコアは、積んだブロック数・高さ・危険ブロックの使用数で決まります。',
];

const kansouGoiRules = [
  '表示されたひらがなブロックを使って2文字以上の単語を作ります。',
  '作った単語が辞書に存在すれば得点を獲得します。',
  '2文字：2点、3文字：4点、4文字：7点、5文字：11点、6文字以上：15点です。',
  '同じ単語は1ゲーム中に1回しか使えません。',
  '1人プレイは制限時間内のスコアアタックです。',
  '2〜6人プレイは交互に単語を作り、得点を競います。',
  'リタイアすると負けとなり、最後に残った者が勝者となります。',
];

const pixelFarmRules = [
  '7×7の畑に作物を植え、育てて収穫する180秒のスコアアタックゲームです。',
  '画面上に表示される3種類の作物から1つ選び、空いているマスに植えます。',
  '作物は「即成熟」「15秒で成熟」「30秒で成熟」の3種類に分かれています。',
  '作物ごとに周囲の成長を早めたり、増殖したりする固有効果があります。',
  '成熟した同じ作物が縦・横・斜め一直線に2個以上並ぶと収穫できます。',
  '収穫したい作物を指でなぞり、指を離すとまとめて収穫されます。',
  '一度に収穫できるのは最大7個までで、収穫数が多いほど高得点です。',
  '得点は2個10点、3個30点、4個60点、5個100点、6個120点、7個150点です。',
  'いちごは収穫時に1個につき追加で10点獲得できます。',
  '収穫するとキラキラ演出が発生し、成熟時には成長エフェクトが表示されます。',
  '5秒以内に続けて収穫するとコンボとなり、得点倍率が上昇します。',
  '畑が埋まった場合はシャベルを1回だけ使って好きな作物を取り除けます。',
  'シャベルを使った後も植えられなくなった場合、ゲーム終了です。',
  '制限時間終了時のスコアが最終結果となります。',
];

const rankingDraftRules = [
  'お題に対して、上位に入りそうな候補を先にドラフト指名するパーティゲームです。',
  'プレイ人数は3〜8人です。',
  '候補数は基本的にプレイヤー人数+3です。ただし3人プレイのときだけ人数+2です。',
  '各プレイヤーは候補を1つ指名します。同じ候補を複数人が指名しても構いません。',
  '指名が被らなかったプレイヤーは、その候補を獲得します。',
  '指名が被ったプレイヤーだけで、まだ獲得されていない残り候補から再指名します。',
  '全員の獲得候補が確定したら、投票フェーズに進みます。',
  '投票では、候補に1位・2位・3位をつけます。',
  '候補カードは、1回目タップで1位、2回目タップで2位、3回目タップで3位になります。',
  '自分が獲得した候補は1位にはできません。ただし2位・3位には入れられます。',
  '投票点は、1位が+3票、2位が+2票、3位が+1票です。',
  '票数が多い候補からランキングを決め、同票の場合は同順位として扱います。',
  '自分が獲得した候補の順位に応じて得点します。1位は5点、2位は3点、3位は2点、4位以下は0点です。',
  '4ラウンド制で、4ラウンド目だけ獲得点が2倍になります。',
  '4ラウンド終了時に、合計得点が最も高いプレイヤーが勝利です。',
  '誰にも獲得されなかった候補が上位に入っても得点者はいませんが、結果発表で表示されます。',
];

const majorityJackRules = [
  'お題に対して全員が1回目の回答を行い、その後の会話で多数派を読み合うパーティゲームです。',
  'プレイ人数は3〜8人を想定しています。',
  'ゲームは「1回目回答」「90秒会話」「2回目回答」「結果発表」の流れで進みます。',
  '1回目回答の票数は公開されません。',
  '会話中は、本当のことも嘘も混ぜながら、自分が多数派に入れるように探ります。',
  '2回目回答では、1回目と同じ選択肢を維持しても、別の選択肢に変更しても構いません。',
  '2回目回答後、最終的な多数派を判定します。',
  '単独多数派の選択肢に入ったプレイヤーは+2点です。',
  '同票多数派の選択肢に入ったプレイヤーは+1点です。',
  '1回目から回答を変更して多数派に入った場合、追加で+1点です。',
  '多数派に入れなかったプレイヤーは-1点です。',
  '例：侍から忍者に変更して多数派に入った場合は、ジャック成功として+3点です。',
  '例：忍者から忍者を維持して多数派に入った場合は、維持成功として+2点です。',
  'ラウンドを繰り返し、合計得点が最も高いプレイヤーが勝利です。',
];

const averageEscapeRules = [
  'お題に対して全員が1〜100の数字で回答するパーティゲームです。',
  'プレイ人数は3〜10人です。',
  '回答はスライダーで入力でき、数値を直接入力することもできます。',
  '各ラウンドごとに勝利条件がランダムで決まります。',
  '勝利条件には、平均に一番近い人、平均から一番遠い人、平均より上で一番近い人、平均より下で一番近い人、中央値に一番近い人、端っこ手前などがあります。',
  '全員の回答後、平均値・中央値・最高値・最低値を表示します。',
  '勝利条件を満たしたプレイヤーは+2点です。',
  '平均値または中央値に完全一致した場合は、追加で+2点のピタリボーナスを得ます。',
  '同点の場合は、該当者全員が得点します。',
  '基本は5ラウンド制で、設定で3・5・7ラウンドから選べます。',
  '最終ラウンド終了時に、合計得点が最も高いプレイヤーが勝利です。',
];

const commonSenseEscapeRules = [
  '実際のデータに基づいた割合を予想するパーティゲームです。',
  'プレイヤーは0〜100%の範囲で数値を予想します。',
  '正解値から離れた分だけ持ち点から減点されます。',
  'ぴったり正解した場合は+100点です。',
  '毎ラウンド、正解値から一番遠かった人を「今回一番常識なかった人」として発表します。',
  '一番遠い人が複数いる場合は、全員を表示します。',
  '初期持ち点は50・100・150・200点から選べます。',
  '脱落者が出た時、持ち点が最も高いプレイヤーが勝利です。',
];

const matchingpairtrisRules = [
  'お題に対して全員が1つずつ回答します。',
  '回答は全員が入力するまで非公開です。',
  '同じ回答をした人数によって得点が変わります。',
  '1人だけなら-1点、2人一致なら+3点、3人一致なら+2点、4人以上一致なら0点です。',
  '全5ラウンド行い、合計点が最も高い人が勝利です。',
];

const stoneBridgeRules = [
  '全員で共通の50マスの橋を渡るチキンレースゲームです。',
  '自分の番では「進む」か「やめる」を選びます。',
  '安全なマスを進むと、このターンの仮得点が+1点されます。',
  '「やめる」を選ぶと、仮得点を合計点に加算して手番を終了します。',
  '壊れるマスを踏むと、そのターンの仮得点は0点になり、強制ストップします。',
  '壊れた場合でも前進でき、次回は壊れたマスの次から再開します。',
  '壊れるマスは2〜9個のランダムで、数も位置も公開されません。',
  '誰かが50マス目に到達するとゲーム終了です。',
  'ゴールしたプレイヤーには+10点のボーナスが入ります。',
  '最終的に合計点が最も高いプレイヤーが勝利です。',
];

const niceAuctionRules = [
  '商品の本当の価値を予想しながら入札するオークションゲームです。',
  '各商品には本当の価値がありますが、入札中には公開されません。',
  '表示されるのは商品名と評判2つだけです。',
  'プレイヤーは自由なタイミングで入札者と金額を選んで入札します。',
  '現在価格より高い金額でなければ入札できません。',
  '30秒間入札が更新されなければ、その価格がハンマープライスになります。',
  'ハンマープライスが価値以下なら、落札者は「価値−落札額」の点数を獲得します。',
  '価値を超えていた場合、落札者は「超過分×2」のマイナス点を受けます。',
  '落札者以外はそのラウンド0点です。',
  '5〜10ラウンド行い、合計点が最も高いプレイヤーが勝利です。',
];

const shittakaKingRules = [
  'お題についてプレゼン者が90秒間それっぽく説明し、聞き手が本当に知っていたかを見抜くゲームです。',
  'お題は全員に共有されます。',
  'プレゼン開始前に、プレゼン者だけが「知ってる」か「知らない」を選びます。',
  'この選択は結果発表まで公開されません。',
  'プレゼン中は、30秒・45秒・60秒・75秒のタイミングで追加質問が表示されます。',
  'プレゼン者は追加質問にも答えながら、90秒間話し続けます。',
  'プレゼン終了後、聞き手は1人ずつ端末を回して「知ってる」か「知らない」に投票します。',
  '聞き手は、投票が正解なら+1点、不正解なら0点です。',
  '聞き手の投票は多数決で全体判定されます。',
  '同数の場合、プレゼン者は失敗扱いとなり得点は0点です。',
  'プレゼン者が「知ってる」で全体判定も「知ってる」なら+1点です。',
  'プレゼン者が「知ってる」で全体判定が「知らない」なら+3点です。',
  'プレゼン者が「知らない」で全体判定が「知ってる」なら+2点です。',
  'プレゼン者が「知らない」で全体判定も「知らない」なら0点です。',
  '全員が1回ずつプレゼンしたらゲーム終了です。',
  '合計得点が最も高いプレイヤーが勝利です。',
];

const budgetMeetingRules = [
  '話し合いながら100％の予算配分を決める心理戦ゲームです。',
  'ゲーム開始時に3〜7ラウンドから選択します。',
  '各ラウンドで1つのお題と5つの予算項目が表示されます。',
  '各プレイヤーには本人だけが見える秘密目標が1つ配られます。',
  '秘密目標は他のプレイヤーには公開されません。',
  '話し合い時間は3分です。',
  '5つの項目に合計100％になるよう予算を割り振ります。',
  '合計が100％のときだけ予算を確定できます。',
  '1端末版では全員で相談しながら予算を調整します。',
  '複数端末版では、そのラウンドのホストだけが予算を操作できます。',
  '複数端末版のホストはラウンドごとに順番で交代します。',
  '他のプレイヤーは現在の予算配分をリアルタイムで確認できます。',
  '秘密目標を達成したプレイヤーは5点獲得します。',
  '全ラウンド終了時、合計得点が最も高いプレイヤーの勝利です。',
];

const fightenRules = [
  '26個の選択肢から1つずつ選び、ランキングの1位〜10位をすべて見つけるランキング予想ゲームです。',
  'プレイ人数は2〜8人で、1台の端末を順番に回してプレイします。',
  'ゲーム開始時に3〜7ラウンド、またはランダムを選択します。',
  '各ラウンドでは、お題・ランキングの出典元・26個の選択肢が表示されます。',
  '自分のターンでは、まだ選ばれていない26個の選択肢から1つを選びます。',
  '選んだものがランキングの1位〜10位に入っていれば、その順位が公開され、その順位に応じた得点を獲得します。',
  '選んだものがランキングの11位以下だった場合はランキング外となり、得点は入りません。',
  '一度誰かが選んだ選択肢は、そのラウンド中はもう一度選ぶことができません。',
  '選択結果が発表されたら、次のプレイヤーに端末を渡してターンを交代します。',
  '1位は1点、2位は2点、3位は3点、4位は4点、5位は5点、6位は6点、7位は7点、8位は8点、9位は9点です。',
  '10位を見つけた場合は、このゲーム最高得点となる15点を獲得します。',
  '見つかった順位はその場でランキング表に公開され、まだ見つかっていない順位は伏せられたままゲームが続きます。',
  'ランキングの1位〜10位がすべて見つかった時点で、そのラウンドは終了します。',
  'ラウンド終了後、そのラウンドで獲得した得点と累計得点を確認します。',
  '全ラウンド終了時に、合計得点が最も高いプレイヤーが勝利です。',
  '合計得点が同じ場合は、10位を当てた回数が多いプレイヤーを上位とします。',
  '10位的中数も同じ場合は、TOP10を当てた回数が多いプレイヤーを上位とします。',
  'それでも同点の場合は同時優勝です。',
];

const gameRegistry = [
  {
    id: 'online-home',
    title: '複数端末プレイ',
    shortDescription: '部屋に入り、複数端末で遊ぶオンラインモード。',
    players: 'オンライン',
    status: 'テスト',
    component: OnlineHome,
    rules: [
      '複数端末プレイでは、ホストが部屋を作り、他のプレイヤーが部屋番号で参加します。',
      '部屋に入ったあと、複数端末プレイに対応したゲームだけを選べます。',
    ],
    ruleImages: [],
  },
  {
    id: 'swasant-trois',
    title: 'スワサント・トロワ',
    image: '/game-icons/swasant-trois.png',
    shortDescription: '宣言値と実値がズレる、ブラフ重視の累積カードゲーム。',
    players: '2〜8人',
    status: 'プレイ可能',
    component: SwasantTroisGame,
    rules: swasantTroisRules,
    ruleImages: ['/rules/swasant-trois-1.png'],
  },
  {
    id: 'color-detox',
    title: 'カラーデトックス',
    image: '/game-icons/color-detox.png',
    shortDescription: '文字を読むか、色を見るか。脳を混乱させる反射系パーティゲーム。',
    players: '2〜8人',
    status: 'プレイ可能',
    component: ColorDetoxGame,
    rules: colorDetoxRules,
    ruleImages: ['/rules/color-detox-1.png'],
  },
  {
    id: 'hidden-card-trial',
    title: '伏せ札裁判',
    image: '/game-icons/hidden-card-trial.png',
    shortDescription: '裏向きのカードをめぐって証言し、嘘を見抜くブラフ・推理ゲーム。',
    players: '3〜6人',
    status: 'プレイ可能',
    component: HiddenCardTrialGame,
    rules: hiddenCardTrialRules,
    ruleImages: ['/rules/hidden-card-trial-1.png'],
  },
  {
    id: 'bluffman-poker',
    title: 'ブラフマンポーカー',
    image: '/game-icons/bluffman-poker.png',
    shortDescription: '自分のカードだけを見て、会話・チェンジ・降りる判断で戦う心理戦ポーカー。',
    players: '3〜6人',
    status: 'プレイ可能',
    component: BluffmanPokerGame,
    rules: bluffmanPokerRules,
    ruleImages: ['/rules/bluffman-poker-1.png'],
  },
  {
    id: 'jyojaku-memory',
    title: '情弱衰弱',
    image: '/game-icons/jyojaku-memory.png',
    shortDescription: '問題文から同じ答えを見抜く、新感覚クイズ神経衰弱。',
    players: '2〜6人',
    status: 'プレイ可能',
    component: JyojakuMemoryGame,
    rules: jyojakuMemoryRules,
    ruleImages: ['/rules/jyojaku-memory-1.png'],
  },
  {
    id: 'providence',
    title: 'プロヴァイデンス',
    image: '/game-icons/providence.png',
    shortDescription: '毎ラウンド勝ち方が変わる、読み合い特化カードゲーム。',
    players: '3〜6人',
    status: 'プレイ可能',
    component: ProvidenceGame,
    rules: providenceRules,
    ruleImages: ['/rules/providence-1.png'],
  },
  {
    id: 'frontline-seven',
    title: 'フロントライン７',
    image: '/game-icons/frontline-seven.png',
    shortDescription: 'スート相性と読み合いで戦う、2人専用ラインバトルゲーム。',
    players: '2人専用',
    status: 'プレイ可能',
    component: FrontlineSevenGame,
    rules: frontlineSevenRules,
    ruleImages: ['/rules/frontline-seven-1.png'],
  },
  {
    id: 'number-cross',
    title: 'ナンバークロス',
    image: '/game-icons/number-cross.png',
    shortDescription: '数字の合計とチップの色、2つの勝ち筋を狙う5×5の数字対戦ゲーム。',
    players: '1〜2人',
    status: 'プレイ可能',
    component: NumberCrossGame,
    rules: numberCrossRules,
    ruleImages: ['/rules/number-cross-1.png'],
  },
  {
    id: 'open-legion',
    title: 'オープンレギオン',
    image: '/game-icons/open-legion.png',
    shortDescription: '5×5盤面でトランプを召喚・前進させ、相手陣地を占領する2人対戦ゲーム。',
    players: '2人専用',
    status: 'プレイ可能',
    component: OpenLegionGame,
    rules: openLegionRules,
    ruleImages: ['/rules/open-legion-1.png'],
  },
  {
    id: 'alter-line',
    title: 'オルタライン',
    image: '/game-icons/alter-line.png',
    shortDescription: '3×3盤面にトランプを配置し、ライン役で得点を競う1〜2人用ゲーム。',
    players: '1〜2人',
    status: 'プレイ可能',
    component: AlterLineGame,
    rules: alterLineRules,
    ruleImages: ['/rules/alter-line-1.png'],
  },
  {
    id: 'smart-werewolf',
    title: 'スマート人狼',
    image: '/game-icons/smart-werewolf.png',
    shortDescription: 'クイズの少数派が人狼になる正体隠匿ゲーム。',
    players: '3〜10人',
    status: 'プレイ可能',
    component: SmartWerewolfGame,
    rules: smartWerewolfRules,
    ruleImages: ['/rules/smart-werewolf-1.png'],
  },
  {
    id: 'instabile-tower',
    title: 'インスタビレタワー',
    shortDescription: '物理演算でブロックを積み上げる、1〜2人用タワーゲーム。',
    players: '1〜2人',
    status: '開発中',
    component: null,
    rules: instabileTowerRules,
    isDevelopment: true,
    ruleImages: [],
  },
  {
    id: 'kansou-goi',
    title: '換装語彙',
    image: '/game-icons/kansou-goi.png',
    shortDescription: 'ひらがなを組み合わせて単語を作る、1〜6人用ことばゲーム。',
    players: '1〜6人',
    status: 'プレイ可能',
    component: KansouGoiGame,
    rules: kansouGoiRules,
    ruleImages: ['/rules/kansou-goi-1.png'],
  },
  {
    id: 'pixel-farm',
    title: 'ピクセル農園',
    image: '/game-icons/pixel-farm.png',
    shortDescription: '7×7の畑で作物を育てて連鎖収穫！180秒で高得点を狙う農園スコアアタック。',
    players: '1人専用',
    status: 'プレイ可能',
    component: PixelFarmGame,
    rules: pixelFarmRules,
    ruleImages: ['/rules/pixel-farm-1.png',],
  },
  {
    id: 'ranking-draft',
    title: 'ランキングドラフト',
    image: '/game-icons/ranking-draft.png',
    shortDescription: '人気ランキングの上位候補を先に取り合い、投票結果で得点する3〜8人用ドラフト系パーティゲーム。',
    players: '3〜8人',
    status: 'プレイ可能',
    component: RankingDraftGame,
    rules: rankingDraftRules,
    ruleImages: ['/rules/ranking-draft-1.png'],
  },
  {
    id: 'majority-jack',
    title: 'マジョリティジャック',
    image: '/game-icons/majorrity-jack.png',
    shortDescription: '回答の流行を把握して、多数派を奪いにいく3〜8人用心理パーティゲーム。',
    players: '3〜8人',
    status: 'プレイ可能',
    component: MajorityJackGame,
    rules: majorityJackRules,
    ruleImages: ['/rules/majority-jack-1.png'],
  },
  {
    id: 'average-escape',
    title: '平均値から逃げろ',
    image: '/game-icons/average-escape.png',
    shortDescription: '1〜100の数字で答え、平均に寄るか逃げるかを毎回読み合う3〜10人用パーティゲーム。',
    players: '3〜10人',
    status: 'プレイ可能',
    component: AverageEscapeGame,
    rules: averageEscapeRules,
    ruleImages: ['/rules/average-escape-1.png'],
  },
  {
    id: 'common-sense-escape',
    title: 'それは常識ないって',
    image: '/game-icons/common-sense-escape.png',
    shortDescription:
      '実際の割合データを予想し、正解値から一番ズレた人が発表される2〜8人用データ推測ゲーム。',
    players: '2〜8人',
    status: 'プレイ可能',
    component: CommonSenseEscapeGame,
    rules: commonSenseEscapeRules,
    ruleImages: ['/rules/common-sense-escape.png'],
  },
  {
    id: 'matching-pairtris',
    title: 'マッチングペアトリス',
    image: '/game-icons/matching-pairtris.png',
    shortDescription: 'ちょうどいい人数で回答を被らせる、読み合いワードゲーム。',
    players: '3〜8人',
    status: 'プレイ可能',
    component: MatchingPairtrisGame,
    rules: matchingpairtrisRules,
    ruleImages: ['/rules/matching-pairtris-1.png'],
  },
  {
    id: 'stone-bridge',
    title: '石橋は叩いてなんぼ',
    shortDescription: '共通の橋を進む、落ちても前に進めるチキンレースゲーム。',
    players: '2〜8人',
    status: 'プレイ可能',
    component: StoneBridgeGame,
    rules: stoneBridgeRules,
    ruleImages: ['/rules/stone-bridge-1.png'],
    image: '/game-icons/stone-bridge.png',
  },
  {
    id: 'nice-auction',
    title: 'NICEオークション！',
    shortDescription: '本当の価値を超えないギリギリを狙う自由入札オークション。',
    players: '2〜8人',
    status: 'プレイ可能',
    component: NiceAuctionGame,
    rules: niceAuctionRules,
    ruleImages: ['/rules/nice-auction-1.png'],
    image: '/game-icons/nice-auction.png',
  },
  {
    id: 'shittaka-king',
    title: '知ったか王',
    image: '/game-icons/shittaka-king.png',
    shortDescription: '知ってるのか、知ったかぶりなのかを見抜く即興プレゼン正体当てゲーム。',
    players: '3〜8人',
    status: 'プレイ可能',
    component: ShittakaKingGame,
    rules: shittakaKingRules,
    ruleImages: ['/rules/shittaka-king-1.png'],
  },
  {
    id: 'budget-meeting',
    title: 'せーので予算会議',
    image: '/game-icons/budget-meeting.png',
    shortDescription: '話し合いで100%の予算を配分。全員が秘密目標を持つ心理戦ゲーム。',
    players: '2〜8人',
    status: 'プレイ可能',
    component: BudgetMeetingGame,
    rules: budgetMeetingRules,
    ruleImages: ['/rules/budget-meeting-1.png'],
  },
  {
    id: 'fighten',
    title: 'Fighten!!',
    image: '/game-icons/fighten.png',
    shortDescription: '26択からランキング1位〜10位を予想！特に10位的中が熱いランキング予想ゲーム。',
    players: '2〜8人',
    status: 'プレイ可能',
    component: FightenGame,
    rules: fightenRules,
    ruleImages: ['/rules/fighten-1.png'],
  },
];

const APP_PLAYERS_STORAGE_KEY = 'mini-game-hiroba-players';

function createDefaultPlayers(count = 4) {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    name: `プレイヤー${index + 1}`,
  }));
}

function loadSavedPlayers() {
  try {
    const savedText = localStorage.getItem(APP_PLAYERS_STORAGE_KEY);

    if (!savedText) {
      return createDefaultPlayers(4);
    }

    const savedPlayers = JSON.parse(savedText);

    if (!Array.isArray(savedPlayers) || savedPlayers.length === 0) {
      return createDefaultPlayers(4);
    }

    return savedPlayers
      .slice(0, 10)
      .map((player, index) => ({
        id: index + 1,
        name:
          typeof player?.name === 'string' && player.name.trim()
            ? player.name
            : `プレイヤー${index + 1}`,
      }));
  } catch (error) {
    console.error(error);
    return createDefaultPlayers(4);
  }
}

function resizeEditablePlayers(players, count) {
  return Array.from({ length: count }, (_, index) => {
    const existing = players[index];

    return {
      id: index + 1,
      name: existing ? existing.name : `プレイヤー${index + 1}`,
    };
  });
}

function buildGamePlayers(players, count) {
  return Array.from({ length: count }, (_, index) => {
    const existing = players[index];
    const fallbackName = `プレイヤー${index + 1}`;

    return {
      id: index + 1,
      name: existing?.name?.trim() ? existing.name.trim() : fallbackName,
    };
  });
}

function DevelopmentGame({ title }) {
  return (
    <div className="screen-card emphasis-card">
      <p className="eyebrow">COMING SOON</p>
      <h2>{title}</h2>
      <p>
        このゲームは現在開発中です。
      </p>
    </div>
  );
}

function GameImagePlaceholder({ game }) {
  if (game.image) {
    return (
      <div
        className="game-card-image has-image"
        style={{ backgroundImage: `url(${game.image})` }}
        aria-hidden="true"
      />
    );
  }

  return (
    <div className={`game-card-image ${game.isDevelopment ? 'development' : ''}`} aria-hidden="true">
      <span>{game.isDevelopment ? '工事中' : game.title.slice(0, 2)}</span>
    </div>
  );
}

function RuleImageViewer({ game, imageIndex, setImageIndex }) {
  const images = game.ruleImages ?? [];

  if (images.length === 0) {
    return (
      <div className="rule-image-empty">
        <p>このゲームの画像ルールはまだ登録されていません。</p>
      </div>
    );
  }

  const currentImage = images[imageIndex] ?? images[0];

  return (
    <div className="rule-image-viewer">
      <div className="rule-image-frame">
        <img
          src={currentImage}
          alt={`${game.title} ルール画像 ${imageIndex + 1}`}
        />
      </div>

      {images.length > 1 ? (
        <div className="rule-image-pager">
          {images.map((image, index) => (
            <button
              key={`${game.id}-rule-image-${image}`}
              type="button"
              className={`secondary-btn ${imageIndex === index ? 'active' : ''}`}
              onClick={() => setImageIndex(index)}
            >
              {index + 1}枚目
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function buildRuleText(game) {
  return [
    `【${game.title}】`,
    game.shortDescription,
    '',
    '■ ルール',
    ...game.rules.map((rule, index) => `${index + 1}. ${rule}`),
  ].join('\n');
}

function getGamePlayerRange(game) {
  const numbers =
    game.players?.match(/\d+/g)?.map(Number) ?? [];

  if (numbers.length === 0) {
    return {
      min: Number.MAX_SAFE_INTEGER,
      max: Number.MAX_SAFE_INTEGER,
    };
  }

  if (numbers.length === 1) {
    return {
      min: numbers[0],
      max: numbers[0],
    };
  }

  return {
    min: numbers[0],
    max: numbers[1],
  };
}

function sortGamesByPlayerCount(games) {
  return [...games].sort((gameA, gameB) => {
    const playerRangeA = getGamePlayerRange(gameA);
    const playerRangeB = getGamePlayerRange(gameB);

    if (playerRangeA.min !== playerRangeB.min) {
      return playerRangeA.min - playerRangeB.min;
    }

    if (playerRangeA.max !== playerRangeB.max) {
      return playerRangeA.max - playerRangeB.max;
    }

    return 0;
  });
}

function canPlayWithCount(game, count) {
  const numbers = game.players.match(/\d+/g)?.map(Number) ?? [];

  if (numbers.length === 0) return true;

  if (numbers.length === 1) {
    return count === numbers[0];
  }

  const [min, max] = numbers;
  return count >= min && count <= max;
}

export default function App() {
  const [selectedGameId, setSelectedGameId] = useState(gameRegistry[0].id);
  const [appScreen, setAppScreen] = useState('home');
  const [playerFilter, setPlayerFilter] = useState('');
  const [appPlayers, setAppPlayers] = useState(() => loadSavedPlayers());
  const [ruleViewMode, setRuleViewMode] = useState('image');
  const [ruleImageIndex, setRuleImageIndex] = useState(0);
  const [playResetKey, setPlayResetKey] = useState(0);
  const [isResettingGame, setIsResettingGame] = useState(false);
  const [isOnlineMode, setIsOnlineMode] = useState(false);
  const [isPlayRuleOpen, setIsPlayRuleOpen] = useState(false);
  const [cacheStatus, setCacheStatus] = useState({icons: {loaded: 0,total: 0,},rules: {loaded: 0,total: 0,},loaded: 0,total: 0,percent: 0,isComplete: false,});

  useEffect(() => {
    const CACHE_NAME = 'mini-game-hiroba-offline-v1';

    const iconPaths = [
      ...new Set(
        gameRegistry
          .map((game) => game.image)
          .filter(Boolean)
      ),
    ];

    const ruleImagePaths = [
      ...new Set(
        gameRegistry
          .flatMap((game) => game.ruleImages ?? [])
          .filter(Boolean)
      ),
    ];

    const total = iconPaths.length + ruleImagePaths.length;

    let cancelled = false;

    const updateStatus = ({ loadedIcons, loadedRules }) => {
      const loaded = loadedIcons + loadedRules;

      setCacheStatus({
        icons: {
          loaded: loadedIcons,
          total: iconPaths.length,
        },
        rules: {
          loaded: loadedRules,
          total: ruleImagePaths.length,
        },
        loaded,
        total,
        percent: total === 0 ? 100 : Math.round((loaded / total) * 100),
        isComplete: total === 0 || loaded >= total,
      });
    };

    const saveToCache = async () => {
      if (!('caches' in window)) {
        updateStatus({
          loadedIcons: 0,
          loadedRules: 0,
        });
        return;
      }

      const cache = await caches.open(CACHE_NAME);

      let loadedIcons = 0;
      let loadedRules = 0;

      updateStatus({ loadedIcons, loadedRules });

      for (const src of iconPaths) {
        if (cancelled) return;

        try {
          const cached = await cache.match(src);

          if (!cached) {
            const response = await fetch(src, { cache: 'reload' });

            if (response.ok) {
              await cache.put(src, response.clone());
            }
          }

          loadedIcons += 1;
          updateStatus({ loadedIcons, loadedRules });
        } catch (error) {
          console.error(`アイコン保存失敗: ${src}`, error);
        }
      }

      for (const src of ruleImagePaths) {
        if (cancelled) return;

        try {
          const cached = await cache.match(src);

          if (!cached) {
            const response = await fetch(src, { cache: 'reload' });

            if (response.ok) {
              await cache.put(src, response.clone());
            }
}

          loadedRules += 1;
          updateStatus({ loadedIcons, loadedRules });
        } catch (error) {
          console.error(`ルール画像保存失敗: ${src}`, error);
        }
      }
    };

    saveToCache();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const loadingScreen = document.getElementById('app-loading-screen');

    if (!loadingScreen) return undefined;

    const timer = window.setTimeout(() => {
      loadingScreen.classList.add('is-hidden');

      window.setTimeout(() => {
        loadingScreen.remove();
      }, 350);
    }, 1500);

    return () => window.clearTimeout(timer);
  }, []);
  
  useEffect(() => {
    try {
      localStorage.setItem(
        APP_PLAYERS_STORAGE_KEY,
        JSON.stringify(appPlayers)
      );
    } catch (error) {
      console.error(error);
    }
  }, [appPlayers]);

  const activePlayerCount = useMemo(() => {
    const count = Number(playerFilter.trim());

    if (!Number.isInteger(count) || count <= 0) {
      return appPlayers.length;
    }

    return Math.min(10, Math.max(1, count));
  }, [playerFilter, appPlayers.length]);

  const editableAppPlayers = useMemo(
    () => resizeEditablePlayers(appPlayers, activePlayerCount),
    [appPlayers, activePlayerCount]
  );

  const gamePlayers = useMemo(
    () => buildGamePlayers(appPlayers, activePlayerCount),
    [appPlayers, activePlayerCount]
  );

  const filteredGames = useMemo(() => {
    const trimmedValue = playerFilter.trim();

    const baseGames = gameRegistry.filter(
      (game) => game.id !== 'online-home'
    );

    if (!trimmedValue) {
      return sortGamesByPlayerCount(baseGames);
    }

    const count = Number(trimmedValue);

    if (!Number.isInteger(count) || count <= 0) {
      return sortGamesByPlayerCount(baseGames);
    }

    const playableGames = baseGames.filter((game) =>
      canPlayWithCount(game, count)
    );

    return sortGamesByPlayerCount(playableGames);
  }, [playerFilter]);

  const selectedGame = useMemo(
    () => gameRegistry.find((game) => game.id === selectedGameId) ?? gameRegistry[0],
    [selectedGameId]
  );

  const ActiveComponent = selectedGame.component;
  const hasRuleImages = (selectedGame.ruleImages ?? []).length > 0;

  const handlePlayerFilterChange = (value) => {
    setPlayerFilter(value);

    const count = Number(value.trim());

    if (!Number.isInteger(count) || count <= 0 || count > 10) {
      return;
    }

    setAppPlayers((prev) => resizeEditablePlayers(prev, count));
  };

  const updateAppPlayerName = (playerId, name) => {
    setAppPlayers((prev) => {
      const basePlayers = resizeEditablePlayers(prev, activePlayerCount);

      return basePlayers.map((player) =>
        player.id === playerId
          ? {
              ...player,
              name,
            }
          : player
      );
    });
  };

  const handleSelectGame = (gameId) => {
    const nextGame = gameRegistry.find((game) => game.id === gameId);
    const hasImages = (nextGame?.ruleImages ?? []).length > 0;

    setSelectedGameId(gameId);
    setRuleViewMode(hasImages ? 'image' : 'text');
    setRuleImageIndex(0);
    setPlayResetKey((prev) => prev + 1);
    setIsResettingGame(false);
    setAppScreen('gameDetail');
  };

  const handleBackToHome = () => {
    setIsResettingGame(false);
    setAppScreen('home');
  };

  const handleGoToPlay = () => {
    if (selectedGame.isDevelopment) return;

    setPlayResetKey((prev) => prev + 1);
    setIsResettingGame(false);
    setIsPlayRuleOpen(false);
    setAppScreen('gamePlay');

    window.setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 0);
  };

  const handleBackToDetail = () => {
    setIsResettingGame(false);
    setAppScreen('gameDetail');
  };

  const handleResetGameSettings = () => {
    setIsResettingGame(true);
    setPlayResetKey((prev) => prev + 1);

    window.setTimeout(() => {
      setIsResettingGame(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 0);
  };

  const shareRulesAsText = async () => {
    const text = buildRuleText(selectedGame);

    if (navigator.share) {
      await navigator.share({
        title: `${selectedGame.title} ルール`,
        text,
      });
      return;
    }

    await navigator.clipboard.writeText(text);
    alert('ルールをクリップボードにコピーしました。');
  };

  const shareRuleImage = async () => {
    const images = selectedGame.ruleImages ?? [];
    const imageUrl = images[ruleImageIndex];

    if (!imageUrl) {
      alert('共有できるルール画像がありません。');
      return;
    }

    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();

      const fileName = imageUrl.split('/').pop() || `${selectedGame.id}-rule.png`;
      const file = new File([blob], fileName, {
        type: blob.type || 'image/png',
      });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${selectedGame.title} ルール画像`,
          text: `${selectedGame.title}のルール画像です。`,
          files: [file],
        });
        return;
      }

      window.open(imageUrl, '_blank', 'noopener,noreferrer');
    } catch (error) {
      console.error(error);
      window.open(imageUrl, '_blank', 'noopener,noreferrer');
    }
  };

  if (isOnlineMode) {
    return (
      <div className="app-shell">
        <header className="app-header">
          <div>
            <p className="eyebrow">MOBILE FAST GAME HUB</p>
            <h1>ミニゲーム広場</h1>
          </div>
        </header>

        <main className="layout single-column">
          <section className="game-panel">

          <OnlineHome
            defaultPlayerName={
              appPlayers[0]?.name?.trim()
                ? appPlayers[0].name.trim()
                : 'プレイヤー'
            }
            onOpenSingle={() => {
              setIsResettingGame(false);
              setIsPlayRuleOpen(false);
              setSelectedGameId(gameRegistry[0].id);
              setAppScreen('home');
              setIsOnlineMode(false);

              window.setTimeout(() => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }, 0);
            }}
          />
          </section>
        </main>
      </div>
    );
  }

  return (
    <>
      {appScreen === 'home' && (
        <Home
          games={filteredGames}
          onSelectGame={handleSelectGame}
          onOpenOnline={() => setIsOnlineMode(true)}
          cacheStatus={cacheStatus}
          playerFilter={playerFilter}
          onPlayerFilterChange={handlePlayerFilterChange}
          players={editableAppPlayers}
          onPlayerNameChange={updateAppPlayerName}
        />
      )}

      {appScreen !== 'home' && (
        <div className="app-shell">
          <header className="app-header">
            <div>
              <p className="eyebrow">MOBILE FAST GAME HUB</p>
              <h1>ミニゲーム広場</h1>
            </div>
          </header>

          <main className="layout single-column">

            {appScreen === 'gameDetail' && (
              <section className="game-panel">
                <div className={`screen-card intro-card ${selectedGame.isDevelopment ? 'emphasis-card' : ''}`}>
                  <div>
                    <p className="eyebrow">
                      {selectedGame.isDevelopment ? 'COMING SOON' : 'SELECTED GAME'}
                    </p>
                    <h2>{selectedGame.title}</h2>
                    <p>{selectedGame.shortDescription}</p>
                  </div>

                  <div className={`rule-box ${ruleViewMode === 'image' ? 'rule-box-image-mode' : ''}`}>
                    <h3>{selectedGame.isDevelopment ? '開発中' : 'ルール説明'}</h3>

                    {ruleViewMode === 'image' ? (
                      <RuleImageViewer
                        game={selectedGame}
                        imageIndex={ruleImageIndex}
                        setImageIndex={setRuleImageIndex}
                      />
                    ) : (
                      <ol className="rule-list">
                        {selectedGame.rules.map((rule, index) => (
                          <li key={`${selectedGame.id}-rule-${index}`}>
                            {rule}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>

                  <div className="button-row detail-actions">
                    <button
                      type="button"
                      className="primary-btn"
                      onClick={handleGoToPlay}
                      disabled={selectedGame.isDevelopment}
                    >
                      {selectedGame.isDevelopment ? '現在開発中' : 'このゲームを始める'}
                    </button>

                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => {
                        if (ruleViewMode === 'image') {
                          setRuleViewMode('text');
                          return;
                        }

                        if (hasRuleImages) {
                          setRuleViewMode('image');
                        }
                      }}
                      disabled={!hasRuleImages && ruleViewMode === 'text'}
                    >
                      {ruleViewMode === 'image' ? 'テキスト表示へ' : '画像表示へ'}
                    </button>

                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={shareRuleImage}
                      disabled={!hasRuleImages}
                    >
                      画像で共有
                    </button>

                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={handleBackToHome}
                    >
                      ホームへ戻る
                    </button>
                  </div>
                </div>
              </section>
            )}

            {appScreen === 'gamePlay' && (
              <section className="game-panel">
                {isPlayRuleOpen && (
                  <div
                    className="rule-modal-overlay"
                    onClick={() => setIsPlayRuleOpen(false)}
                  >
                    <div
                      className="rule-modal"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="rule-modal-header">
                        <h3>{selectedGame.title} のルール</h3>

                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => setIsPlayRuleOpen(false)}
                        >
                          閉じる
                        </button>
                      </div>

                      <RuleImageViewer
                        game={selectedGame}
                        imageIndex={ruleImageIndex}
                        setImageIndex={setRuleImageIndex}
                      />
                    </div>
                  </div>
                )}

                <div className="screen-card intro-card">
                  <div>
                    <p className="eyebrow">NOW PLAYING</p>
                    <h2>{selectedGame.title}</h2>
                  </div>

                  <div className="play-header-actions three-actions">
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => setIsPlayRuleOpen((prev) => !prev)}
                      disabled={!hasRuleImages}
                    >
                      ゲーム詳細を見る
                    </button>

                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={handleResetGameSettings}
                    >
                      ゲーム設定へ戻る
                    </button>

                    <button
                      type="button"
                      className="secondary-btn home-return-btn"
                      onClick={handleBackToHome}
                    >
                      ホームへ戻る
                    </button>
                  </div>
                </div>

                {!isResettingGame ? (
                  <ErrorBoundary
                    key={`${selectedGame.id}-${playResetKey}-${gamePlayers.map((player) => player.name).join('-')}`}
                  >
                    {ActiveComponent ? (
                      <GameSessionBoundary>
                        <ActiveComponent
                          key={`${selectedGame.id}-${playResetKey}`}
                          players={gamePlayers}
                          playerCount={gamePlayers.length}
                        />
                      </GameSessionBoundary>
                    ) : (
                      <DevelopmentGame title={selectedGame.title} />
                    )}
                  </ErrorBoundary>
                ) : null}
              </section>
            )}
          </main>
        </div>
      )}
    </>
  );
}
