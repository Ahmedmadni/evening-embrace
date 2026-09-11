import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth/auth";
import { listManagedContent, type ManagedContentItem } from "./contentAdmin";
import {
  replaceManagedQuestions,
  type Question,
  type QuestionCategory,
  type QuestionType,
} from "@/lib/game/questions";
import {
  DARE_REWARD_BY_INTENSITY,
  replaceManagedDares,
  type DareCard,
  type DareCategory,
} from "@/lib/game/dares";
import {
  replaceManagedTruthQuestions,
  type TruthCategory,
  type TruthQuestion,
} from "@/lib/game/truth";
import {
  replaceManagedLuckyActions,
  type LuckyAction,
  type LuckyCategoryId,
} from "@/lib/game/luckyWheel";

const managedImages = new Map<string, string>();

function text(item: ManagedContentItem, field: "title" | "body", lang: "ar" | "en") {
  return item[`${field}_${lang}`] || item[`body_${lang}`] || item[`title_${lang}`] || "";
}

function metadataString(item: ManagedContentItem, key: string): string | undefined {
  const value = item.metadata?.[key];
  return typeof value === "string" ? value : undefined;
}

function metadataStrings(item: ManagedContentItem, key: string): string[] | undefined {
  const value = item.metadata?.[key];
  return Array.isArray(value) && value.every((entry) => typeof entry === "string")
    ? value
    : undefined;
}

export function applyManagedContent(items: ManagedContentItem[]): void {
  const questions: Question[] = [];
  const truths: TruthQuestion[] = [];
  const dares: DareCard[] = [];
  const rewards: LuckyAction[] = [];
  managedImages.clear();

  for (const item of items.filter((entry) => entry.enabled)) {
    const id = `managed:${item.id}`;
    if (item.kind === "image" && item.image_url) {
      managedImages.set(item.game_id, item.image_url);
      continue;
    }

    if (item.kind === "question") {
      const promptAr = text(item, "body", "ar");
      const promptEn = text(item, "body", "en") || promptAr;
      if (!promptAr) continue;
      if (item.game_id === "truth") {
        truths.push({
          id,
          category: (metadataString(item, "category") as TruthCategory) || "desire",
          intensity: item.intensity,
          textAr: promptAr,
          textEn: promptEn,
          enabled: true,
        });
      } else {
        const optionsAr = metadataStrings(item, "optionsAr");
        const optionsEn = metadataStrings(item, "optionsEn");
        questions.push({
          id,
          category: (metadataString(item, "category") as QuestionCategory) || "private",
          type: (metadataString(item, "questionType") as QuestionType) || "free_answer",
          intensity: item.intensity,
          promptAr,
          promptEn,
          ...(optionsAr ? { optionsAr } : {}),
          ...(optionsEn ? { optionsEn } : {}),
          enabled: true,
        });
      }
      continue;
    }

    if (item.kind === "rule") {
      const textAr = text(item, "body", "ar");
      const textEn = text(item, "body", "en") || textAr;
      if (!textAr) continue;
      dares.push({
        id,
        category: (metadataString(item, "category") as DareCategory) || "private",
        intensity: item.intensity,
        textAr,
        textEn,
        rewardPoints: DARE_REWARD_BY_INTENSITY[item.intensity],
        enabled: true,
      });
      continue;
    }

    if (item.kind === "reward") {
      const label = text(item, "title", "ar");
      const detail = text(item, "body", "ar") || label;
      if (!label) continue;
      rewards.push({
        id,
        label,
        detail,
        icon: metadataString(item, "icon") || "Sparkles",
        points: item.intensity * 15,
        intensity: item.intensity,
        preferenceIds: item.intensity === 3 ? ["bold_dares", "private_rewards"] : ["light_dares", "bold_dares"],
        weight: 8,
        categoryId: (metadataString(item, "category") as LuckyCategoryId) || "surprise",
      });
    }
  }

  replaceManagedQuestions(questions);
  replaceManagedTruthQuestions(truths);
  replaceManagedDares(dares);
  replaceManagedLuckyActions(rewards);
}

/** Returns the newest enabled override for this game, or the bundled fallback. */
export function managedImageForGame(gameId: string, fallback: string): string {
  return managedImages.get(gameId) || managedImages.get("global") || fallback;
}

/** Loads published content once Cloud auth/config has settled. Local mode remains instant. */
export function ManagedContentLoader({ children }: { children: ReactNode }) {
  const { loading, remoteAvailable } = useAuth();
  const [, setRevision] = useState(0);

  useEffect(() => {
    if (loading || !remoteAvailable) return;
    let active = true;
    void listManagedContent()
      .then((items) => {
        if (!active) return;
        applyManagedContent(items);
        setRevision((revision) => revision + 1);
      })
      .catch(() => {
        // Bundled content is always a complete offline-safe fallback.
      });
    return () => {
      active = false;
    };
  }, [loading, remoteAvailable]);

  return children;
}
