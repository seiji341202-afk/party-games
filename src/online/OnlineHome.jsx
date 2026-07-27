import { OnlineLobby } from './OnlineLobby';
import './OnlineHome.css';

const onlineGameRegistry = [
  {
    id: 'average-escape-online',
    title: '平均値から逃げろ',
    status: 'プレイ可能',
    minPlayers: 3,
    maxPlayers: 10,
    image: '/game-icons/average-escape.png',
  },
  {
    id: 'majority-jack-online',
    title: 'マジョリティジャック',
    status: 'プレイ可能',
    minPlayers: 3,
    maxPlayers: 8,
    image: '/game-icons/majorrity-jack.png',
  },
  {
    id: 'ranking-draft-online',
    title: 'ランキングドラフト',
    status: 'プレイ可能',
    minPlayers: 3,
    maxPlayers: 8,
    image: '/game-icons/ranking-draft.png',
  },
  {
    id: 'kansou-goi-online',
    title: '換装語彙',
    status: 'プレイ可能',
    minPlayers: 2,
    maxPlayers: 8,
    image: '/game-icons/kansou-goi.png',
  },
  {
    id: 'smart-werewolf-online',
    title: 'スマート人狼',
    status: 'プレイ可能',
    minPlayers: 3,
    maxPlayers: 10,
    image: '/game-icons/smart-werewolf.png',
  },
  {
    id: 'frontline-seven-online',
    title: 'フロントライン７',
    status: 'プレイ可能',
    minPlayers: 2,
    maxPlayers: 2,
    image: '/game-icons/frontline-seven.png',
  },
  {
    id: 'providence-online',
    title: 'プロヴァイデンス',
    status: 'プレイ可能',
    minPlayers: 3,
    maxPlayers: 6,
    image: '/game-icons/providence.png',
  },
  {
    id: 'bomb-oni-online',
    title: 'ボムおに！',
    status: 'プレイ可能',
    minPlayers: 3,
    maxPlayers: 6,
    image: '/game-icons/bomb-oni.png',
  },
  {
    id: 'common-sense-escape-online',
    title: 'それは常識ないって',
    status: 'プレイ可能',
    minPlayers: 2,
    maxPlayers: 8,
    image: '/game-icons/common-sense-escape.png',
  },
  {
    id: 'chiki-chiki-chicken-race-online',
    title: 'チキチキチキンレース',
    status: 'プレイ可能',
    minPlayers: 2,
    maxPlayers: 8,
    image: '/game-icons/chiki-chiki-chicken-race.png',
  },
  {
    id: 'ng-word-online',
    title: 'NGワード',
    status: 'プレイ可能',
    minPlayers: 2,
    maxPlayers: 8,
    image: '/game-icons/ng-word.png',
  },
  {
    id: 'matching-pairtris-online',
    title: 'マッチングペアトリス',
    status: 'プレイ可能',
    minPlayers: 3,
    maxPlayers: 8,
    image: '/game-icons/matching-pairtris.png',
  },
  {
    id: 'nice-auction-online',
    title: 'NICEオークション！',
    status: 'プレイ可能',
    minPlayers: 2,
    maxPlayers: 8,
    image: '/game-icons/nice-auction.png',
  },
  {
    id: 'shittaka-king-online',
    title: '知ったか王',
    status: 'プレイ可能',
    minPlayers: 3,
    maxPlayers: 8,
    image: '/game-icons/shittaka-king.png',
  },
  {
    id: 'sugoroku-paralelo-online',
    title: 'すごろくパラレーロ',
    status: 'プレイ可能',
    minPlayers: 3,
    maxPlayers: 8,
    image: '/game-icons/sugoroku-paralelo.png',
  },
  {
    id: 'budget-meeting-online',
    title: 'せーので予算会議',
    status: 'プレイ可能',
    minPlayers: 2,
    maxPlayers: 8,
    image: '/game-icons/budget-meeting.png',
  },
  {
    id: 'bibi-bingo-online',
    title: 'BI・BI・ビンゴ‼',
    status: 'プレイ可能',
    minPlayers: 2,
    maxPlayers: 10,
    image: '/game-icons/bibi-bingo.png',
  },
];

const sortedOnlineGameRegistry = [...onlineGameRegistry].sort((a, b) => {
  if (a.minPlayers !== b.minPlayers) {
    return a.minPlayers - b.minPlayers;
  }

  if (a.maxPlayers !== b.maxPlayers) {
    return a.maxPlayers - b.maxPlayers;
  }

  return 0;
});

export function OnlineHome({
  onOpenSingle,
  defaultPlayerName = 'プレイヤー',
}) {
  return (
    <OnlineLobby
      onlineGames={sortedOnlineGameRegistry}
      onBack={onOpenSingle}
      onOpenSingle={onOpenSingle}
      defaultPlayerName={defaultPlayerName}
    />
  );
}

export default OnlineHome;