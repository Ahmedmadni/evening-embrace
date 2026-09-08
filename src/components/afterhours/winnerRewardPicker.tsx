import { useMemo, useState } from "react";
import { Crown, Images, Sparkles } from "lucide-react";
import { AhButton, Panel } from "./base";
import { CommandRewardPicker } from "./commandRewardPicker";
import { localPlayStorage } from "@/lib/game/localPlayStorage";
import { activePositionIds, getPositionImageUrl } from "@/lib/game/positionDeck";
import type { PlayerSlot } from "@/lib/game/types";

type RewardType = "position" | "command";
type Stage = "choice" | RewardType;

const rewardKey = (sessionId: string) => `after-hours:winner-reward:v1:${sessionId}`;

function alreadyClaimed(sessionId: string): boolean {
  if (typeof window === "undefined") return false;
  return localPlayStorage.getItem(rewardKey(sessionId)) === "claimed";
}

function markClaimed(sessionId: string) {
  localPlayStorage.setItem(rewardKey(sessionId), "claimed");
}

export function WinnerRewardPicker({
  sessionId,
  winner,
  player1Name,
  player2Name,
}: {
  sessionId: string;
  winner: PlayerSlot;
  player1Name: string;
  player2Name: string;
}) {
  const [stage, setStage] = useState<Stage>("choice");
  const [claimed, setClaimed] = useState(() => alreadyClaimed(sessionId));
  const [selectedPosition, setSelectedPosition] = useState<number | null>(null);
  const positionChoices = useMemo(
    () => activePositionIds().slice().sort(() => Math.random() - 0.5).slice(0, 3),
    [sessionId],
  );
  const winnerName = winner === "player1" ? player1Name : player2Name;

  const done = () => {
    markClaimed(sessionId);
    setClaimed(true);
  };

  if (claimed) return null;

  if (stage === "command") {
    return (
      <Panel className="space-y-4 border-secondary/35 bg-secondary/5">
        <p className="text-center text-xs font-bold text-secondary-foreground">
          الجائزة لـ {winnerName}
        </p>
        <CommandRewardPicker
          sessionId={sessionId}
          rewardId={`${sessionId}:winner`}
          viewer={winner}
          player1Name={player1Name}
          player2Name={player2Name}
          onDone={done}
        />
      </Panel>
    );
  }

  if (stage === "position") {
    return (
      <Panel className="space-y-4 border-secondary/35 bg-secondary/5">
        <div className="text-center">
          <Images className="mx-auto size-8 text-secondary-foreground" aria-hidden />
          <h2 className="mt-2 text-h3">كارت وضعية للفائز</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            يختار {winnerName} كارتًا واحدًا. ظهوره اقتراح فقط والتنفيذ يحتاج موافقة الطرفين.
          </p>
        </div>
        {selectedPosition !== null ? (
          <>
            <img
              src={getPositionImageUrl(selectedPosition)}
              alt={`وضعية ${selectedPosition}`}
              className="mx-auto max-h-[55vh] w-full rounded-2xl bg-muted object-contain"
            />
            <AhButton block onClick={done}>تم اختيار الجائزة</AhButton>
          </>
        ) : (
          <div className="grid grid-cols-3 gap-3">
            {positionChoices.map((id, index) => (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedPosition(id)}
                className="relative aspect-[3/4] overflow-hidden rounded-2xl border-2 border-primary bg-primary text-primary-foreground shadow-soft press"
                aria-label={`اختيار كارت الوضعية ${index + 1}`}
              >
                <span className="absolute inset-2 rounded-xl border border-white/30" />
                <Sparkles className="absolute inset-0 m-auto size-7" aria-hidden />
                <span className="absolute inset-x-2 bottom-3 text-center text-[10px] font-bold">
                  كارت {index + 1}
                </span>
              </button>
            ))}
          </div>
        )}
      </Panel>
    );
  }

  return (
    <Panel className="space-y-4 border-secondary/35 bg-secondary/5">
      <div className="text-center">
        <Crown className="mx-auto size-9 text-secondary-foreground" aria-hidden />
        <h2 className="mt-2 text-h2">جائزة الفائز</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {winnerName} يختار كارت وضعية أو كارت حكم. لا توجد عقوبة لو اتفقتم على التخطي.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <AhButton block onClick={() => setStage("position")}>
          <Images className="size-4" aria-hidden />
          كارت وضعية
        </AhButton>
        <AhButton block variant="outline" onClick={() => setStage("command")}>
          <Crown className="size-4" aria-hidden />
          كارت حكم
        </AhButton>
      </div>
      <AhButton block variant="ghost" onClick={done}>تخطي الجائزة بدون عقوبة</AhButton>
    </Panel>
  );
}
