import { useEffect, useState } from "react";
import { DoorOpen, Eye, Flame, Heart, MoonStar, Play, Repeat2, ScrollText, Sparkles, Trophy } from "lucide-react";
import { AhButton, Panel, SectionTitle } from "@/components/afterhours/base";
import { OnlineGameRuntimeV2Panel as R18RuntimePanel } from "@/components/afterhours/onlineGameRuntimeV2R18";
import { getPositionImageUrl } from "@/lib/game/positionDeck";
import { MIDNIGHT_MEMORY_GAME_ID, useRemoteGameLobby } from "@/lib/remote/gameLobby";
import type { RemoteNightSessionV2 } from "@/lib/remote/nightInvitations";
import {
  chooseRemoteMidnightMemoryPowerV2,
  endRemoteMidnightMemoryV2,
  flipRemoteMidnightMemoryV2,
  resolveRemoteMidnightMemoryV2,
  startRemoteMidnightMemoryV2,
  useRemoteMidnightMemoryV2,
  type MemoryCardKind,
  type MemoryCardView,
  type MidnightMemoryRuntime,
} from "@/lib/remote/remoteMidnightMemoryV2";

type Lang="ar"|"en";
type JsonObject=Record<string,unknown>;

export function OnlineGameRuntimeV2Panel({session,lang}:{session:RemoteNightSessionV2;lang:Lang}){
  const lobby=useRemoteGameLobby(session.currentGame?null:session.sessionId,session.revision);
  const api=useRemoteMidnightMemoryV2(session.currentGame===MIDNIGHT_MEMORY_GAME_ID?session.sessionId:null,session.revision);
  const [busy,setBusy]=useState(false); const [localError,setLocalError]=useState<string|null>(null);
  const isSelection=!session.currentGame&&lobby.status?.lockedGame===MIDNIGHT_MEMORY_GAME_ID;
  const isRuntime=session.currentGame===MIDNIGHT_MEMORY_GAME_ID;
  if(!isSelection&&!isRuntime)return <R18RuntimePanel session={session} lang={lang}/>;

  if(isSelection)return <section className="mt-5"><SectionTitle>{lang==="ar"?"ذاكرة منتصف الليل":"Midnight Memory"}</SectionTitle><Panel className="space-y-4 border-primary/35 text-center"><MoonStar className="mx-auto size-10 text-primary"/><h2 className="text-lg font-bold">{lang==="ar"?"اكشفوا أزواج شبكة 4×4":"Match pairs across a 4×4 grid"}</h2><p className="text-xs leading-relaxed text-muted-foreground">{lang==="ar"?"كل تطابق يمنح نقاطًا أو قوة. تطابق الوضعية يضيفها إلى Final Reward Pool فقط ولا يعني تنفيذها.":"Every match grants points or a power. A Position match only enters the Final Reward Pool and never means execution."}</p><ConsentNote lang={lang}/><AhButton block size="lg" disabled={busy} onClick={async()=>{setBusy(true);const result=await startRemoteMidnightMemoryV2(session.sessionId,session.revision);setLocalError(result.error);setBusy(false);}}><Play className="size-4"/>{busy?(lang==="ar"?"جاري خلط الشبكة…":"Shuffling board…"):(lang==="ar"?"ابدأوا اللعبة":"Start game")}</AhButton>{localError||lobby.error?<ErrorText text={localError??lobby.error??""}/>:null}</Panel></section>;
  if(api.loading&&(!api.runtime||!api.assets))return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang==="ar"?"جاري مزامنة الشبكة…":"Syncing board…"}</Panel>;
  if(!api.runtime||!api.assets)return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang==="ar"?"مستنيين حالة اللعبة…":"Waiting for game state…"}</Panel>;

  const runtime=api.runtime; const phase=stringValue(runtime.state["phase"]); const turn=stringValue(runtime.state["currentTurn"]);
  const scores=objectValue(runtime.state["scores"]); const last=objectValue(runtime.state["lastResult"]); const outcome=objectValue(runtime.state["outcome"]);
  const finalPool=numberArray(runtime.state["finalPool"]); const isMyTurn=turn===runtime.mySlot;
  const run=async(action:()=>Promise<{error:string|null}>)=>{setBusy(true);setLocalError(null);const result=await action();setLocalError(result.error);await api.refresh();setBusy(false);};
  return <section className="mt-6 space-y-4"><div className="flex items-center justify-between gap-3"><SectionTitle>{lang==="ar"?"ذاكرة منتصف الليل":"Midnight Memory"}</SectionTitle><span className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">{lang==="ar"?"شبكة 4×4":"4×4 board"}</span></div><div className="grid grid-cols-2 gap-2"><Score label={lang==="ar"?"أنت":"You"} value={numberValue(scores?.[runtime.mySlot])}/><Score label={session.partnerDisplayName??(lang==="ar"?"الشريك":"Partner")} value={numberValue(scores?.[runtime.mySlot==="player1"?"player2":"player1"])}/></div>{last?<LastResult result={last} lang={lang}/>:null}{runtime.status==="completed"||phase==="complete"?<Completed outcome={outcome} finalPool={finalPool} mySlot={runtime.mySlot} partnerName={session.partnerDisplayName} lang={lang}/>:<><Panel className="space-y-3"><div className="flex items-center justify-between"><p className="text-sm font-bold">{isMyTurn?(lang==="ar"?"دورك":"Your turn"):(lang==="ar"?"دور الشريك":"Partner's turn")}</p><p className="text-xs text-muted-foreground">{phaseLabel(phase,lang)}</p></div><div className="grid grid-cols-4 gap-2">{api.assets.board.map(card=><MemoryCard key={card.slot} card={card} disabled={busy||!isMyTurn||(phase!=="pick_first"&&phase!=="pick_second")||card.kind!==undefined||card.matched} lang={lang} onFlip={()=>void run(()=>flipRemoteMidnightMemoryV2(runtime,card.slot))}/>)}</div></Panel>{phase==="resolve_pair"?<Panel className="space-y-3 text-center"><Eye className="mx-auto size-7 text-primary"/><p className="text-xs text-muted-foreground">{lang==="ar"?"البطاقتان مكشوفتان للطرفين قبل الحل.":"Both cards are visible to both players before resolution."}</p>{isMyTurn?<AhButton block disabled={busy} onClick={()=>void run(()=>resolveRemoteMidnightMemoryV2(runtime))}>{lang==="ar"?"تحقق من التطابق":"Resolve pair"}</AhButton>:<p className="text-xs font-semibold">{lang==="ar"?"مستنيين اللاعب الحالي يحل الزوج…":"Waiting for the active player to resolve…"}</p>}</Panel>:null}{phase==="power_choice"?<SwapChoice runtime={runtime} busy={busy} mine={isMyTurn} lang={lang} onChoose={(use)=>void run(()=>chooseRemoteMidnightMemoryPowerV2(runtime,use))}/>:null}</>}<ConsentNote lang={lang}/><AhButton variant="outline" size="sm" block disabled={busy} onClick={()=>void run(()=>endRemoteMidnightMemoryV2(runtime.sessionId,runtime.sessionRevision))}><DoorOpen className="size-4"/>{lang==="ar"?"إنهاء بدون عقوبة":"End without penalty"}</AhButton>{localError||api.error?<ErrorText text={localError??api.error??""}/>:null}</section>;
}

function MemoryCard({card,disabled,lang,onFlip}:{card:MemoryCardView;disabled:boolean;lang:Lang;onFlip:()=>void}){
  const visible=card.kind!==undefined;
  return <button type="button" disabled={disabled} onClick={onFlip} aria-label={visible?kindLabel(card.kind as MemoryCardKind,lang):`${lang==="ar"?"بطاقة مخفية":"Hidden card"} ${card.slot+1}`} className={(card.matched?"border-success/35 bg-success/5 opacity-75":visible?"border-primary bg-primary/5":"border-border bg-card")+" flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl border p-1 transition"}>{!visible?<MoonStar className="size-6 text-muted-foreground"/>:card.kind==="position"&&card.positionId?<img src={getPositionImageUrl(card.positionId)} alt={`#${card.positionId}`} className="h-full w-full rounded-lg object-contain"/>:<PowerFace kind={card.kind as MemoryCardKind} lang={lang}/>}</button>;
}

function PowerFace({kind,lang}:{kind:MemoryCardKind;lang:Lang}){
  const Icon=kind==="command"?ScrollText:kind==="fire"?Flame:kind==="love"?Heart:Repeat2;
  return <div className="space-y-1 text-center"><Icon className="mx-auto size-6 text-primary"/><span className="block text-[9px] font-bold">{kindLabel(kind,lang)}</span></div>;
}

function SwapChoice({runtime,busy,mine,lang,onChoose}:{runtime:MidnightMemoryRuntime;busy:boolean;mine:boolean;lang:Lang;onChoose:(use:boolean)=>void}){
  return <Panel className="space-y-3 text-center"><Repeat2 className="mx-auto size-8 text-primary"/><h2 className="text-h3">{lang==="ar"?"قوة تبديل النقاط":"Score Swap power"}</h2><p className="text-xs text-muted-foreground">{lang==="ar"?"استخدام القوة اختياري. يمكنك تبديل رصيدَي النقاط أو الاحتفاظ بالنتيجة الحالية.":"Using the power is optional. Swap both scores or keep the current result."}</p>{mine?<div className="grid grid-cols-2 gap-2"><AhButton disabled={busy} onClick={()=>onChoose(true)}>{lang==="ar"?"استخدم التبديل":"Use Swap"}</AhButton><AhButton variant="outline" disabled={busy} onClick={()=>onChoose(false)}>{lang==="ar"?"احتفظ بالنقاط":"Keep scores"}</AhButton></div>:<p className="text-xs font-semibold">{lang==="ar"?"مستنيين قرار اللاعب صاحب القوة…":"Waiting for the power owner's choice…"}</p>}</Panel>;
}

function LastResult({result,lang}:{result:JsonObject;lang:Lang}){
  const matched=result["matched"]===true; const kind=stringValue(result["pairKind"]); const points=numberValue(result["pointsAwarded"]); const shared=numberValue(result["sharedBonus"]);
  return <Panel className="space-y-1 text-center"><p className="font-bold">{matched?(lang==="ar"?`تطابق! +${points} نقطة`:`Match! +${points} points`):(lang==="ar"?"لا يوجد تطابق — انتقل الدور":"No match — turn passed")}</p>{matched&&kind?<p className="text-xs text-muted-foreground">{kindLabel(kind as MemoryCardKind,lang)}{shared?` · +${shared} ${lang==="ar"?"للشريك":"to partner"}`:""}</p>:null}{result["turnKept"]===true?<p className="text-xs font-semibold text-success">{lang==="ar"?"قوة Command أبقت الدور":"Command power kept the turn"}</p>:null}</Panel>;
}

function Completed({outcome,finalPool,mySlot,partnerName,lang}:{outcome:JsonObject|null;finalPool:number[];mySlot:"player1"|"player2";partnerName:string|null;lang:Lang}){
  const winner=stringValue(outcome?.["winner"]); const [index,setIndex]=useState(0); const [choice,setChoice]=useState<"suggestion"|"soft_pass"|null>(null);
  useEffect(()=>setChoice(null),[index]);
  const winnerName=winner==="tie"?(lang==="ar"?"تعادل":"Tie"):winner===mySlot?(lang==="ar"?"أنت الفائز":"You win"):`${partnerName??(lang==="ar"?"الشريك":"Partner")} ${lang==="ar"?"هو الفائز":"wins"}`;
  const active=finalPool[index];
  return <div className="space-y-4"><Panel className="space-y-3 text-center"><Trophy className="mx-auto size-10 text-primary"/><h2 className="text-h2">{winnerName}</h2><p className="text-xs text-muted-foreground">{lang==="ar"?"الفائز هو صاحب أعلى Score. بطاقات الوضعيات أدناه Final Reward Pool وليست موافقة على التنفيذ.":"The highest Score wins. Position cards below form the Final Reward Pool and are not execution consent."}</p></Panel>{active?<Panel className="space-y-3"><img src={getPositionImageUrl(active)} alt={`#${active}`} className="mx-auto max-h-[42vh] w-full rounded-xl object-contain"/><p className="text-center text-xs text-muted-foreground">{choice==="soft_pass"?(lang==="ar"?"تمرير هادئ بلا عقوبة. يمكن اختيار بطاقة أخرى.":"Soft Pass with no penalty. You may choose another card."):choice==="suggestion"?(lang==="ar"?"محفوظة كاقتراح فقط؛ التنفيذ يحتاج موافقة جديدة.":"Saved only as a suggestion; execution needs fresh consent."):(lang==="ar"?`${index+1} من ${finalPool.length}`:`${index+1} of ${finalPool.length}`)}</p><div className="grid grid-cols-3 gap-2"><AhButton size="sm" onClick={()=>setChoice("suggestion")}>{lang==="ar"?"قبول كاقتراح":"Accept suggestion"}</AhButton><AhButton size="sm" variant="outline" onClick={()=>{setIndex(value=>(value+1)%finalPool.length);setChoice(null);}}>{lang==="ar"?"تغيير":"Change"}</AhButton><AhButton size="sm" variant="ghost" onClick={()=>setChoice("soft_pass")}>Soft Pass</AhButton></div></Panel>:null}</div>;
}

function ConsentNote({lang}:{lang:Lang}){return <div className="rounded-xl bg-muted px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">{lang==="ar"?"المحتوى من اختياراتكم المشتركة فقط. أي Position أو مكافأة اقتراح للمرح وليست موافقة على التنفيذ؛ Change وSoft Pass والإنهاء متاحة بلا عقوبة.":"Content comes only from mutual choices. Every Position or reward is playful suggestion, never execution consent; Change, Soft Pass, and ending remain penalty-free."}</div>;}
function Score({label,value}:{label:string;value:number}){return <Panel className="p-3 text-center"><p className="text-[10px] text-muted-foreground">{label}</p><p className="text-2xl font-black text-primary">{value}</p></Panel>;}
function phaseLabel(phase:string|null,lang:Lang){if(phase==="pick_second")return lang==="ar"?"اكشف بطاقة ثانية":"Reveal second card";if(phase==="resolve_pair")return lang==="ar"?"البطاقتان مكشوفتان":"Two cards revealed";if(phase==="power_choice")return lang==="ar"?"قرار قوة Swap":"Swap power choice";return lang==="ar"?"اكشف بطاقة":"Reveal a card";}
function kindLabel(kind:MemoryCardKind,lang:Lang){const ar:Record<MemoryCardKind,string>={position:"وضعية",command:"Command",fire:"Fire",love:"Love",swap:"Swap"};const en:Record<MemoryCardKind,string>={position:"Position",command:"Command",fire:"Fire",love:"Love",swap:"Swap"};return(lang==="ar"?ar:en)[kind];}
function objectValue(value:unknown):JsonObject|null{return value&&typeof value==="object"&&!Array.isArray(value)?value as JsonObject:null;}
function stringValue(value:unknown):string|null{return typeof value==="string"?value:null;}
function numberValue(value:unknown):number{return typeof value==="number"&&Number.isFinite(value)?value:0;}
function numberArray(value:unknown):number[]{return Array.isArray(value)?value.filter((item):item is number=>typeof item==="number"&&Number.isInteger(item)):[];}
function ErrorText({text}:{text:string}){return <p className="rounded-xl border border-destructive/20 bg-destructive/[0.05] px-3 py-2 text-xs font-semibold text-destructive">{text}</p>;}
