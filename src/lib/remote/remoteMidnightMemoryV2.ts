import { useCallback, useEffect, useMemo, useState } from "react";
import { activePositionIds } from "@/lib/game/positionDeck";
import { useAuth } from "@/lib/auth/auth";
import { getSupabaseClient } from "@/lib/supabase/client";

export type MemoryPlayerSlot = "player1" | "player2";
export type MemoryCardKind = "position" | "command" | "fire" | "love" | "swap";
export type MemoryCardView = {
  slot: number;
  kind?: MemoryCardKind | undefined;
  positionId?: number | undefined;
  matched: boolean;
};
export type MidnightMemoryRuntime = {
  sessionId: string;
  sessionRevision: number;
  runtimeRevision: number;
  status: "active" | "completed";
  mySlot: MemoryPlayerSlot;
  state: Record<string, unknown>;
};
export type MidnightMemoryAssets = {
  sessionId: string;
  mySlot: MemoryPlayerSlot;
  board: MemoryCardView[];
};
type ActionResult = { runtime: MidnightMemoryRuntime | null; error: string | null };

function isKind(value: unknown): value is MemoryCardKind {
  return value === "position" || value === "command" || value === "fire" || value === "love" || value === "swap";
}

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function normalizeRuntime(value: unknown): MidnightMemoryRuntime | null {
  const raw=asObject(value); if(!raw || raw["gameId"]!=="midnight_memory") return null;
  const mySlot=raw["mySlot"]; const status=raw["status"];
  if(typeof raw["sessionId"]!=="string" || (mySlot!=="player1"&&mySlot!=="player2") || (status!=="active"&&status!=="completed")) return null;
  return {
    sessionId:raw["sessionId"],
    sessionRevision:typeof raw["sessionRevision"]==="number"?raw["sessionRevision"]:0,
    runtimeRevision:typeof raw["runtimeRevision"]==="number"?raw["runtimeRevision"]:0,
    status,mySlot,state:asObject(raw["state"])??{},
  };
}

function normalizeAssets(value: unknown): MidnightMemoryAssets | null {
  const raw=asObject(value); if(!raw) return null; const mySlot=raw["mySlot"];
  if(typeof raw["sessionId"]!=="string" || (mySlot!=="player1"&&mySlot!=="player2") || !Array.isArray(raw["board"])) return null;
  const board=raw["board"].map((value):MemoryCardView|null=>{
    const card=asObject(value); if(!card || typeof card["slot"]!=="number") return null;
    return {
      slot:card["slot"],
      kind:isKind(card["kind"])?card["kind"]:undefined,
      positionId:typeof card["positionId"]==="number"?card["positionId"]:undefined,
      matched:card["matched"]===true,
    };
  }).filter((card):card is MemoryCardView=>card!==null).sort((a,b)=>a.slot-b.slot);
  return {sessionId:raw["sessionId"],mySlot,board};
}

function friendlyError(message?: string) {
  if(!message) return "حصلت مشكلة في ذاكرة منتصف الليل. جرّب تاني.";
  if(/stale (runtime|session) revision/i.test(message)) return "الحالة اتغيّرت على الجهاز التاني. جاري التحديث.";
  if(message.includes("not your midnight memory")) return "الدور الحالي لشريكك.";
  if(message.includes("slot unavailable")) return "البطاقة دي مكشوفة أو متطابقة بالفعل.";
  if(message.includes("needs four position pairs")) return "محتاجين 4 بطاقات وضعيات مؤهلة على الأقل.";
  if(message.includes("not jointly confirmed")) return "لازم الطرفان يؤكدوا اللعبة أولًا.";
  return "حصلت مشكلة في مزامنة ذاكرة منتصف الليل. جرّب تاني.";
}

async function runtimeRpc(fn:string,args:Record<string,unknown>):Promise<ActionResult>{
  const supabase=getSupabaseClient(); if(!supabase)return{runtime:null,error:"اللعب الأونلاين غير متاح حاليًا."};
  const {data,error}=await supabase.rpc(fn,args);
  return{runtime:error?null:normalizeRuntime(data),error:error?friendlyError(error.message):null};
}

export function startRemoteMidnightMemoryV2(sessionId:string,expectedSessionRevision:number){
  return runtimeRpc("start_locked_remote_midnight_memory_v2",{
    p_session_id:sessionId,p_expected_session_revision:expectedSessionRevision,p_active_position_ids:activePositionIds(),
  });
}

export function flipRemoteMidnightMemoryV2(runtime:MidnightMemoryRuntime,slot:number){
  return runtimeRpc("remote_midnight_memory_flip_v2",{
    p_session_id:runtime.sessionId,p_expected_runtime_revision:runtime.runtimeRevision,p_slot:slot,
  });
}

export function resolveRemoteMidnightMemoryV2(runtime:MidnightMemoryRuntime){
  return runtimeRpc("remote_midnight_memory_resolve_v2",{
    p_session_id:runtime.sessionId,p_expected_runtime_revision:runtime.runtimeRevision,
  });
}

export function chooseRemoteMidnightMemoryPowerV2(runtime:MidnightMemoryRuntime,usePower:boolean){
  return runtimeRpc("remote_midnight_memory_power_v2",{
    p_session_id:runtime.sessionId,p_expected_runtime_revision:runtime.runtimeRevision,p_use_power:usePower,
  });
}

export async function endRemoteMidnightMemoryV2(sessionId:string,expectedSessionRevision:number){
  const supabase=getSupabaseClient(); if(!supabase)return{error:"اللعب الأونلاين غير متاح حاليًا."};
  const {error}=await supabase.rpc("end_remote_game_v2",{p_session_id:sessionId,p_expected_session_revision:expectedSessionRevision});
  return{error:error?friendlyError(error.message):null};
}

export function useRemoteMidnightMemoryV2(sessionId:string|null,sessionRevision?:number){
  const {user,remoteAvailable}=useAuth();
  const [runtime,setRuntime]=useState<MidnightMemoryRuntime|null>(null);
  const [assets,setAssets]=useState<MidnightMemoryAssets|null>(null);
  const [loading,setLoading]=useState(false); const [error,setError]=useState<string|null>(null);
  const supabase=useMemo(()=>remoteAvailable?getSupabaseClient():null,[remoteAvailable]);
  const refresh=useCallback(async()=>{
    if(!supabase||!user||!sessionId){setRuntime(null);setAssets(null);return;}
    setLoading(true);
    const [runtimeResult,assetResult]=await Promise.all([
      supabase.rpc("get_remote_game_runtime_v2",{p_session_id:sessionId}),
      supabase.rpc("get_remote_midnight_memory_assets_v2",{p_session_id:sessionId}),
    ]);
    if(runtimeResult.error||assetResult.error)setError(friendlyError(runtimeResult.error?.message??assetResult.error?.message));
    else{setRuntime(normalizeRuntime(runtimeResult.data));setAssets(normalizeAssets(assetResult.data));setError(null);}
    setLoading(false);
  },[sessionId,supabase,user]);
  useEffect(()=>{void refresh();},[refresh,sessionRevision]);
  useEffect(()=>{
    if(!supabase||!user||!sessionId)return;
    const channel=supabase.channel(`midnight-memory-v2:${sessionId}:${user.id}`)
      .on("postgres_changes",{event:"*",schema:"public",table:"remote_night_game_runtime_v2",filter:`session_id=eq.${sessionId}`},()=>void refresh())
      .subscribe();
    return()=>{void supabase.removeChannel(channel);};
  },[refresh,sessionId,supabase,user]);
  return{runtime,assets,loading,error,refresh};
}
