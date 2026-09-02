import { Trophy } from "lucide-react";
import { AhButton, Panel } from "./base";
import { GameNightScoreboard } from "./director";
import {
  RewardExperienceChoice,
  WinnerRewardExperience,
  type RewardExperienceType,
} from "./rewardCards";
import type { NightWinner } from "@/lib/game/gameDirector";
import type { Player, PlayerSlot, Wallet } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n";

export function DirectorFinalExperience({
  winner,
  players,
  wallets,
  sessionId,
  coupleId,
  selectedReward,
  rewardDone,
  onSelectReward,
  onRewardDone,
  onFinishNight,
}: {
  winner: NightWinner;
  players: Record<PlayerSlot, Player>;
  wallets: Record<PlayerSlot, Wallet>;
  sessionId: string;
  coupleId: string | null;
  selectedReward: RewardExperienceType | null;
  rewardDone: boolean;
  onSelectReward: (choice: RewardExperienceType) => void;
  onRewardDone: () => void;
  onFinishNight: () => void;
}) {
  const { lang } = useI18n();
  const isTie = "tie" in winner && winner.tie;
  const winnerSlot = isTie ? null : (winner as { slot: PlayerSlot }).slot;

  return (
    <div className="animate-scale-in space-y-5">
      <div className="space-y-4 rounded-2xl bg-primary p-6 text-center shadow-elegant">
        <p className="text-xs font-bold text-primary-foreground/70">
          {lang === "ar" ? "خلصت ليلتنا" : "Night complete"}
        </p>
        <div
          className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-primary-foreground/15"
          aria-hidden
        >
          <Trophy className="size-8 text-primary-foreground" strokeWidth={1.75} />
        </div>
        <h1 className="text-display text-primary-foreground">
          {isTie
            ? lang === "ar"
              ? "تعادل"
              : "Tie"
            : players[winnerSlot!].name}
        </h1>
        <p className="text-sm text-primary-foreground/75">
          {isTie
            ? lang === "ar"
              ? "الليلة خلصت من غير فائز واحد."
              : "The night ended level."
            : lang === "ar"
              ? "الفائز يختار مكافأة واحدة."
              : "The winner gets one reward choice."}
        </p>
      </div>

      <GameNightScoreboard players={players} wallets={wallets} />

      {!isTie && winnerSlot && !selectedReward ? (
        <Panel>
          <RewardExperienceChoice selected={null} onSelect={onSelectReward} />
        </Panel>
      ) : null}

      {!isTie && winnerSlot && selectedReward && !rewardDone ? (
        <Panel className="space-y-4">
          <WinnerRewardExperience
            type={selectedReward}
            sessionId={sessionId}
            rewardId={`director-final:${sessionId}`}
            winner={winnerSlot}
            player1Name={players.player1.name}
            player2Name={players.player2.name}
            coupleId={coupleId}
            historySource="director"
            onDone={onRewardDone}
          />
        </Panel>
      ) : null}

      {rewardDone ? (
        <Panel className="border border-success/30 bg-success/8 text-center">
          <p className="font-bold text-success">
            {lang === "ar" ? "المكافأة خلصت" : "Reward completed"}
          </p>
        </Panel>
      ) : null}

      <AhButton
        block
        variant={isTie || rewardDone ? "gold" : "ghost"}
        disabled={!isTie && !rewardDone}
        onClick={onFinishNight}
      >
        {lang === "ar" ? "اقفلوا الليلة" : "Finish night"}
      </AhButton>
    </div>
  );
}
