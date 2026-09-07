export type GameHelpId =
  | "director"
  | "board"
  | "know_me"
  | "truth"
  | "dare"
  | "positions"
  | "commands"
  | "mixed"
  | "last_card_standing"
  | "dice_duel"
  | "secret_sequence"
  | "midnight_draft"
  | "intimacy_sync"
  | "secret_auction"
  | "the_deal"
  | "chain_reaction"
  | "midnight_memory"
  | "double_or_nothing"
  | "crossroads"
  | "the_vault"
  | "midnight_heist"
  | "lucky"
  | "scratch";

export type GameHelpCopy = {
  titleAr: string;
  titleEn: string;
  goalAr: string;
  goalEn: string;
  stepsAr: readonly string[];
  stepsEn: readonly string[];
  noteAr?: string;
  noteEn?: string;
};

export const GAME_HELP: Record<GameHelpId, GameHelpCopy> = {
  director: {
    titleAr: "سيبوا ليلتنا تختار",
    titleEn: "Let the Night Choose",
    goalAr: "وضع تلقائي يبدّل بين الألعاب المتاحة لكم حسب إعدادات السهرة.",
    goalEn: "An automatic mode that rotates through games allowed by tonight's settings.",
    stepsAr: [
      "ابدأوا الوضع وسيختار النظام نوع الجولة التالية.",
      "العبوا الجولة كالمعتاد ثم ارجعوا للمخرج لاختيار الجولة التالية.",
      "يمكن إنهاء الوضع أو أي جولة بدون عقوبة في أي وقت.",
    ],
    stepsEn: [
      "Start the mode and the system chooses the next round type.",
      "Play that round normally, then return for the next selection.",
      "You can end the mode or any round at any time without penalty.",
    ],
  },
  board: {
    titleAr: "لعبة السهرة",
    titleEn: "Couple Board",
    goalAr: "وصل قطعتينك للنهاية قبل الطرف الثاني، مع مفاجآت على الطريق.",
    goalEn: "Get both of your pieces to the finish before your partner while handling board events.",
    stepsAr: [
      "في دورك ارمِ النرد، ثم اختار القطعة التي تريد تحريكها.",
      "المربعات الخاصة قد تعطي نقاطًا أو حركة إضافية أو حدثًا.",
      "لو وقفت على قطعة الطرف الثاني في مربع غير آمن، ترجع قطعته للخلف.",
      "أول لاعب يوصل القطعتين للنهاية يفوز.",
    ],
    stepsEn: [
      "Roll the die on your turn, then choose which piece to move.",
      "Special tiles can add points, movement, or an event.",
      "Landing on your partner outside a safe tile sends their piece back.",
      "The first player to finish both pieces wins.",
    ],
  },
  know_me: {
    titleAr: "اعرفني",
    titleEn: "Know Me",
    goalAr: "اكسب نقاطًا بتخمين إجابة شريكك قبل ما تتكشف.",
    goalEn: "Score by predicting your partner's private answer before it is revealed.",
    stepsAr: [
      "صاحب الإجابة يجاوب في السر.",
      "الطرف الثاني يختار أو يكتب تخمينه.",
      "بعد التخمين تظهر النتيجة ويحسب السيرفر النقاط.",
      "الأدوار تتبادل، والتخطي متاح بدون عقوبة.",
    ],
    stepsEn: [
      "The answering partner submits privately.",
      "The other partner makes a guess.",
      "The result is revealed only after the guess and scoring is server-set.",
      "Turns alternate and skip is always penalty-free.",
    ],
  },
  truth: {
    titleAr: "الصراحة",
    titleEn: "Truth",
    goalAr: "حوار مباشر بينكم بأسئلة متدرجة حسب المستوى المشترك.",
    goalEn: "A direct conversation using questions limited by your shared level.",
    stepsAr: [
      "يظهر سؤال لصاحب الدور.",
      "الإجابة تكون بينكم شفهيًا ولا يحفظ التطبيق نصها.",
      "اضغط تمت الإجابة للانتقال للدور التالي، أو تخطَّ بدون عقوبة.",
    ],
    stepsEn: [
      "A prompt appears for the current partner.",
      "Answer verbally; the app never stores the answer text.",
      "Mark it answered to continue, or skip without penalty.",
    ],
  },
  dare: {
    titleAr: "التحديات",
    titleEn: "Dares",
    goalAr: "تحديات اختيارية من المستوى المتوافق عليه فقط.",
    goalEn: "Optional challenges drawn only from your mutually allowed level.",
    stepsAr: [
      "اكشف تحدي صاحب الدور.",
      "يمكن تغيير التحدي مرة واحدة في الجولة إذا كان الخيار متاحًا.",
      "اختار تم أو تخطي؛ التخطي لا يخصم نقاطًا.",
      "بعد إنهاء الجولة ينتقل الدور للطرف الآخر.",
    ],
    stepsEn: [
      "Reveal the current partner's challenge.",
      "One redraw may be available for the round.",
      "Choose done or skip; skipping never deducts points.",
      "The turn then passes to the other partner.",
    ],
  },
  positions: {
    titleAr: "الوضعيات",
    titleEn: "Positions",
    goalAr: "اختاروا مجموعة كروت من مكتبة الوضعيات ثم مرّوا بها بالترتيب.",
    goalEn: "Build a shared selection from the position-card library, then move through it in order.",
    stepsAr: [
      "اختاروا عدد الكروت المطلوب للجولة.",
      "الكروت تعرض مقلوبة أثناء الاختيار وتُستهلك فقط بعد الاختيار.",
      "بعد اكتمال الاختيارات تبدأ مرحلة العرض والتقييم.",
      "يمكن إنهاء الجولة أو تخطي أي اختيار بدون عقوبة.",
    ],
    stepsEn: [
      "Choose the target number of cards for the night.",
      "Cards stay face-down during selection and are consumed only when selected.",
      "After selection, move through the execution and feedback stage.",
      "End the round or skip any item without penalty.",
    ],
  },
  commands: {
    titleAr: "الأحكام",
    titleEn: "Commands",
    goalAr: "استخدموا الأحكام الشخصية التي اختارها كل طرف للسهرة.",
    goalEn: "Play from the personal commands each partner privately selected for the night.",
    stepsAr: [
      "قبل اللعب يختار كل طرف أحكامه الخاصة وتُحفظ للسهرة دون كشف النص للشريك.",
      "في الدور يظهر حكم مناسب لصاحب الدور من نسخة السهرة المحفوظة.",
      "اختار تم أو تخطي، ثم ينتقل الدور.",
      "التخطي متاح دائمًا بدون عقوبة.",
    ],
    stepsEn: [
      "Before play, each partner privately selects their own command cards for the night.",
      "On a turn, one immutable night command is revealed to its target.",
      "Choose done or skip, then the turn alternates.",
      "Skipping is always penalty-free.",
    ],
  },
  mixed: {
    titleAr: "ليلة مختلطة",
    titleEn: "Mixed Night",
    goalAr: "جولة تجمع الوضعيات والأحكام في مسار واحد.",
    goalEn: "A single flow that mixes position cards and personal commands.",
    stepsAr: [
      "في كل دور يختار النظام نوع العنصر التالي من المحتوى المتاح.",
      "يظهر العنصر لصاحب الدور فقط وقت التنفيذ.",
      "بعد تم أو تخطي ينتقل الدور للطرف الآخر.",
      "لا توجد عقوبة على التخطي ويمكن إنهاء الجولة في أي وقت.",
    ],
    stepsEn: [
      "Each turn, the system chooses the next available asset type.",
      "The item is revealed only when its turn begins.",
      "After done or skip, the turn alternates.",
      "There is no skip penalty and the round can end at any time.",
    ],
  },
  last_card_standing: {
    titleAr: "الكارت الأخير",
    titleEn: "Last Card Standing",
    goalAr: "بطولة 8 كروت حتى يتبقى كارت واحد تختاروه كبطل مشترك.",
    goalEn: "An eight-card tournament that narrows down to one shared champion card.",
    stepsAr: [
      "كل مواجهة تعرض كارتين.",
      "كل طرف يصوّت سرًا لكارته المفضل، ولا يرى اختيار الآخر قبل القفل.",
      "لو اتفقتوا يتأهل الكارت فورًا؛ لو اختلفتوا يحسم نرد السيرفر أيهما يتأهل.",
      "تستمر البطولة 8 ← 4 ← 2 ← 1 حتى يظهر البطل المشترك.",
    ],
    stepsEn: [
      "Each match shows two cards.",
      "Both partners vote privately and neither vote is revealed before both lock.",
      "A matching vote advances that card; a split vote uses the server die as a tie-breaker.",
      "The bracket runs 8 → 4 → 2 → 1 until one shared champion remains.",
    ],
    noteAr: "الكارت البطل نتيجة للعبة فقط، وليس موافقة مسبقة على تنفيذه.",
    noteEn: "The champion is a game result only, never advance consent to execute it.",
  },
  dice_duel: {
    titleAr: "مبارزة النرد",
    titleEn: "Dice Duel",
    goalAr: "اجمع وثبّت نقاطك قبل خصمك من غير ما تخسر رصيد الدور بالمخاطرة.",
    goalEn: "Build and bank points before your partner without busting the current turn pot.",
    stepsAr: [
      "ارمِ النرد في دورك؛ النقاط تدخل أولًا في رصيد الدور غير المثبّت.",
      "بعد رمية ناجحة اختار: ثبّت النقاط وأنهِ دورك، أو خاطر برمية جديدة.",
      "كلما واصلت ترتفع المخاطرة؛ بعض الرميات تمنح درعًا أو تأثير هجوم محدود.",
      "أول لاعب يثبّت مجموع النقاط المطلوب يفوز.",
    ],
    stepsEn: [
      "Roll on your turn; points first enter an unbanked turn pot.",
      "After a safe roll, bank and end the turn or push for another roll.",
      "Risk rises as you continue; special rolls can grant a shield or a bounded attack.",
      "The first player to bank the target score wins.",
    ],
  },
  secret_sequence: {
    titleAr: "الخطة السرية",
    titleEn: "Secret Sequence",
    goalAr: "كل طرف يبني خطة من 3 مراحل سرًا، ثم تكشفوا المراحل وتكوّنوا تسلسلًا مشتركًا.",
    goalEn: "Each partner builds a private three-stage plan, then stages are revealed into a shared sequence.",
    stepsAr: [
      "اختار 3 عناصر مختلفة من الأصول المتاحة لك واقفل خطتك.",
      "الشريك يرى فقط إنك جاهز، ولا يرى محتوى خطتك قبل أن يقفل خطته.",
      "تكشف مرحلة واحدة في كل مرة، ثم يصوّت كل طرف سرًا على الاختيار الذي يفضله.",
      "لا يدخل عنصر للتسلسل المشترك إلا عند تطابق اختياركما.",
    ],
    stepsEn: [
      "Choose three distinct available items and lock your private plan.",
      "Your partner sees only that you are ready until both plans are locked.",
      "Reveal one stage at a time, then both partners vote privately on the preferred proposal.",
      "An item enters the shared sequence only when both votes match.",
    ],
    noteAr: "التطابق اقتراح مشترك فقط؛ Accept / Change / Skip تظل متاحة لاحقًا.",
    noteEn: "A match is only a shared suggestion; Accept / Change / Skip remain available later.",
  },
  midnight_draft: {
    titleAr: "مسودة منتصف الليل",
    titleEn: "Midnight Draft",
    goalAr: "كوّنوا اختيارات السهرة عبر 3 جولات سرية تنتقل فيها العناصر غير المختارة بينكما.",
    goalEn: "Build tonight's picks through three private rounds where unpicked items pass between you.",
    stepsAr: [
      "يستلم كل طرف حزمة خاصة من 3 عناصر مؤهلة حسب الإعدادات المشتركة.",
      "اختار عنصرًا أو تخطَّ؛ الشريك يرى فقط أنك قفلت اختيارك.",
      "بعد قفل الاختيارين يظهر العنصران المختاران فقط، وتمر بقية كل حزمة للطرف الآخر.",
      "بعد 3 جولات تظهر المسودة النهائية، ويمكن إنهاء اللعبة في أي وقت بدون عقوبة.",
    ],
    stepsEn: [
      "Each partner receives a private pack of three mutually eligible items.",
      "Pick one or skip; your partner sees only that your choice is locked.",
      "After both lock, only the two picks are revealed and each remaining pack passes to the other partner.",
      "The final draft appears after three rounds, and the game can end penalty-free at any time.",
    ],
    noteAr: "المسودة اقتراحات فقط وليست موافقة مسبقة؛ Accept / Change / Skip تظل متاحة.",
    noteEn: "Drafted items are suggestions, not advance consent; Accept / Change / Skip remain available.",
  },
  intimacy_sync: {
    titleAr: "تزامن الحميمية",
    titleEn: "Intimacy Sync",
    goalAr: "اختبروا مدى تزامن اختياراتكما عبر 5 جولات سرية بكشف متزامن.",
    goalEn: "Test how closely your choices sync across five private simultaneous-reveal rounds.",
    stepsAr: [
      "يظهر للطرفين نفس اختيارين من المحتوى المؤهل حسب الإعدادات المشتركة.",
      "لكل طرف 15 ثانية ليختار في السر أو يستخدم Soft Pass بدون عقوبة.",
      "لا يرى أي طرف اختيار الآخر قبل قفل الاختيارين؛ بعدها يُكشفان في اللحظة نفسها.",
      "التطابق يضيف 20 نقطة، وبعد 5 جولات تظهر النتيجة والاقتراحات المتطابقة.",
    ],
    stepsEn: [
      "Both partners see the same two options from mutually eligible content.",
      "Each partner has 15 seconds to choose privately or use a penalty-free Soft Pass.",
      "Neither choice is visible until both lock, then both reveal at the same time.",
      "A match adds 20 points; after five rounds the score and matched suggestions appear.",
    ],
    noteAr: "التطابق اقتراح مشترك فقط وليس موافقة مسبقة؛ Accept / Change / Soft Pass تظل متاحة.",
    noteEn: "A match is only a shared suggestion, never advance consent; Accept / Change / Soft Pass remain available.",
  },
  secret_auction: {
    titleAr: "المزاد السري",
    titleEn: "Secret Auction",
    goalAr: "استخدموا 100 رقاقة لكل طرف للمزايدة سرًا على خمس بطاقات مؤهلة من اختياراتكم المشتركة.",
    goalEn: "Use 100 chips each to bid privately across five mutually eligible cards.",
    stepsAr: [
      "يظهر للطرفين نفس العنصر المؤهل حسب المستوى والاختيارات المشتركة.",
      "كل طرف يحدد مزايدته في السر من رصيده الحالي، أو يختار No Bid بقيمة صفر.",
      "لا تظهر القيم حتى يقفل الطرفان؛ بعدها تُكشف المزايدتان معًا ويفوز العرض الأعلى.",
      "كل مزايدة مقفلة تُخصم، والتعادل لا يمنح البطاقة لأي طرف.",
      "بعد خمس جولات تظهر البطاقات الفائزة والرصيد المتبقي.",
    ],
    stepsEn: [
      "Both partners see the same item allowed by the shared level and mutual choices.",
      "Each privately bids from their current balance, or chooses a zero-value No Bid.",
      "Amounts stay hidden until both lock, then reveal together and the higher bid wins.",
      "Every locked bid is spent, and a tie awards the card to neither player.",
      "After five rounds, winning cards and remaining balances are shown.",
    ],
    noteAr: "الفوز بالبطاقة اقتراح فقط وليست موافقة على تنفيذها؛ Accept / Change / Soft Pass تظل متاحة.",
    noteEn: "Winning a card is only a suggestion, never consent to execute it; Accept / Change / Soft Pass remain available.",
  },
  the_deal: {
    titleAr: "الصفقة",
    titleEn: "The Deal",
    goalAr: "تفاوضوا على مجموعتين من خمس بطاقات سرية عبر خمس جولات، مع كشف القيم فقط حتى النهاية.",
    goalEn: "Negotiate two private five-card collections across five rounds while exposing values only until the end.",
    stepsAr: [
      "يستلم كل طرف خمس بطاقات سرية من المحتوى المؤهل حسب اختياراتكم المشتركة.",
      "في كل جولة يعرض كل طرف بطاقة مقلوبة؛ لا يظهر للطرفين إلا قيمة كل عرض.",
      "يختار كل طرف سرًا قبول أو تغيير أو تمرير هادئ. التبديل يحدث فقط عند قبول الطرفين.",
      "التغيير متاح مرة واحدة في الجولة، والتمرير لا يخصم نقاطًا ولا يكشف سبب القرار.",
      "بعد خمس جولات تُكشف المجموعتان معًا؛ جمع ثلاثة أنواع أو أكثر يمنح 15 نقطة تنوع.",
    ],
    stepsEn: [
      "Each partner receives five private cards drawn only from mutually eligible content.",
      "Each round, both offer one card face down; only the two values become visible.",
      "Each privately chooses Accept, Change, or Soft Pass. A swap requires two Accepts.",
      "Change is available once per round; Soft Pass has no penalty and no decision reason is exposed.",
      "After five rounds, both collections reveal together; three or more types earn a 15-point diversity bonus.",
    ],
    noteAr: "كل بطاقة ونتيجة اقتراح فقط وليست موافقة على التنفيذ؛ يمكن التوقف أو تغيير القرار بدون عقوبة.",
    noteEn: "Every card and result is only a suggestion, never execution consent; either partner may stop or change without penalty.",
  },
  chain_reaction: {
    titleAr: "سلسلة التفاعل",
    titleEn: "Chain Reaction",
    goalAr: "ابنوا أطول سلسلة تعاونية ممكنة وقرروا معًا متى تحصلون المكافأة المشتركة.",
    goalEn: "Build the longest cooperative chain you can and jointly decide when to claim the shared reward.",
    stepsAr: [
      "تبدأ السلسلة بمعامل ×1، وتظهر وحدة مؤهلة من اعرفني أو التحديات أو النرد أو الوضعيات أو الأحكام.",
      "في وحدة الوضعيات تظهر 3 بطاقات، ويختار كل طرف سرًا؛ لا تدخل السلسلة إلا البطاقة المتطابقة.",
      "يختار كل طرف سرًا قبول أو تغيير أو Soft Pass؛ لا تكتمل الوحدة إلا بقبول الطرفين.",
      "التغيير أو التمرير يستبدل الوحدة بلا عقوبة وبلا كشف أو استنتاج لسبب القرار.",
      "كل وحدة مكتملة تضيف حلقة وترفع المعامل 0.25 وتزيد المكافأة المشتركة.",
      "بعد النجاح يختار كل طرف سرًا Cash Out أو Continue ونوع الوحدة التالية. أي اختلاف يُحل بالخيار الأكثر أمانًا.",
      "كسر السلسلة وتصفير المكافأة لا يحدث إلا إذا اختاره الطرفان صراحة، والحد الأقصى خمس حلقات.",
    ],
    stepsEn: [
      "The chain starts at ×1 and offers an eligible Know Me, Dare, Dice, Position, or Command module.",
      "A Position module shows three cards; each partner picks privately and only a matching card enters the chain.",
      "Each partner privately chooses Accept, Change, or Soft Pass; a module completes only with two Accepts.",
      "Change or Soft Pass replaces the module without penalty and without exposing or inferring a reason.",
      "Every completed module adds a link, raises the multiplier by 0.25, and grows the shared reward.",
      "After success, each privately chooses Cash Out or Continue and a next module type. Any mismatch resolves to the safer option.",
      "The chain and reward are lost only when both explicitly choose to break it; the maximum is five links.",
    ],
    noteAr: "لا يوجد فائز فردي، وكل وحدة أو مكافأة اقتراح فقط وليست موافقة على التنفيذ.",
    noteEn: "There is no individual winner, and every module or reward is only a suggestion—not execution consent.",
  },
  midnight_memory: {
    titleAr: "ذاكرة منتصف الليل",
    titleEn: "Midnight Memory",
    goalAr: "اكشفوا أزواج شبكة 4×4 واجمعوا أعلى Score مع استخدام القوى في الوقت المناسب.",
    goalEn: "Match a 4×4 board, build the highest Score, and use powers at the right time.",
    stepsAr: [
      "السيرفر يخلط 16 بطاقة: 4 أزواج وضعيات، وأزواج Command وFire وLove وSwap.",
      "في دورك اكشف بطاقتين. لا يظهر وجه أي بطاقة مخفية قبل اختيارها.",
      "التطابق يمنح نقاطًا؛ Command يحتفظ بالدور، Fire يمنح نقاطًا أعلى، Love يمنح الشريك 5 نقاط، وSwap اختياري لتبديل الرصيدين.",
      "تطابق الوضعية لا ينفذها؛ ينقلها فقط إلى Final Reward Pool.",
      "بعد مطابقة كل البطاقات يفوز صاحب أعلى Score، ويمكن قبول أي بطاقة نهائية كاقتراح أو تغييرها أو Soft Pass بلا عقوبة.",
    ],
    stepsEn: [
      "The server shuffles sixteen cards: four Position pairs plus Command, Fire, Love, and Swap pairs.",
      "Reveal two cards on your turn. No hidden face is exposed before selection.",
      "A match grants points; Command keeps the turn, Fire scores more, Love gives the partner five points, and Swap optionally exchanges both scores.",
      "A Position match never executes it; it only moves into the Final Reward Pool.",
      "After all cards match, the highest Score wins; every final card can be accepted as a suggestion, changed, or Soft Passed without penalty.",
    ],
    noteAr: "كل المحتوى من الاختيارات المشتركة فقط، والنتيجة أو بطاقة الوضعية ليست موافقة على التنفيذ وتحتاج موافقة جديدة وقتها.",
    noteEn: "All content comes from mutual choices; no result or Position card is execution consent and fresh consent is still required.",
  },
  double_or_nothing: {
    titleAr: "ضاعف أو لا شيء",
    titleEn: "Double or Nothing",
    goalAr: "احمِ صحتك واكسب أكبر عدد من المواجهات عبر الموازنة بين المخاطرة والـFire Tokens.",
    goalEn: "Protect your health and win the matches by balancing risk against your Fire Tokens.",
    stepsAr: [
      "تبدأون بـ12 صحة و2 Fire Tokens لكل طرف، وتستمر اللعبة حتى خمس مواجهات أو وصول صحة طرف إلى صفر.",
      "في كل مواجهة يختار الطرفان Attack أو Defend في السر؛ لا يظهر الـModifier قبل تثبيت الرميتين.",
      "بعدها يختار كل طرف Risk أو Safe. Risk يضاعف قوة الرمية لكن الرقم 1 يصبح Bust، وSafe يحسب الرقم كما هو.",
      "السيرفر يرمي النرد للطرفين. اختر Keep لتوفير الـToken أو Reroll لصرف Fire Token واحد وإعادة رميتك.",
      "بعد اختيار الطرفين تُكشف الـModifiers ويُحسب الهجوم والدفاع والضرر. الفائز بالمواجهة يضيف Position مؤهلة إلى Final Reward Pool إن كانت المكافآت الخاصة متفقًا عليها.",
      "بعد النهاية يمكن قبول أي Position كاقتراح أو تغييرها أو Soft Pass بلا عقوبة، ويمكن إنهاء اللعبة نفسها في أي وقت.",
    ],
    stepsEn: [
      "Each partner starts with 12 health and two Fire Tokens; play up to five matches or until one health reaches zero.",
      "Each match starts with a private Attack or Defend modifier; it stays hidden until both rolls are final.",
      "Each chooses Risk or Safe. Risk doubles roll power but a one busts, while Safe keeps the face value.",
      "The server rolls for both players. Keep saves the token; Reroll spends one Fire Token on a new roll.",
      "After both decisions, modifiers reveal and attack, defense, and damage resolve. A match winner adds an eligible Position to the Final Reward Pool when private rewards are mutually enabled.",
      "At the end, accept any Position as a suggestion, change it, or Soft Pass without penalty; the game itself can end at any time.",
    ],
    noteAr: "الـModifier السري وحده خاص حتى الكشف. المحتوى لا يدخل إلا في Reward layer، وكل نتيجة اقتراح وليست موافقة على التنفيذ.",
    noteEn: "Only the modifier is private until reveal. Content enters only the reward layer, and every result is a suggestion—not execution consent.",
  },
  crossroads: {
    titleAr: "مفترق الطرق",
    titleEn: "Crossroads",
    goalAr: "اصنعوا حكاية مشتركة عبر خمس مفترقات واختيارات سرية بلا إجابة خاطئة.",
    goalEn: "Build a shared story through five private-choice crossroads with no wrong answer.",
    stepsAr: [
      "تمرون عبر خمس مفترقات سردية، وفي كل فصل يظهر طريقان آمنان.",
      "يختار كل طرف طريقًا في السر، ولا يعرض النظام الاختيارات الفردية مطلقًا.",
      "إذا تطابق الاختياران يرتفع مؤشر التناغم؛ وإذا اختلفا تنتقلون إلى جسر محايد بلا خسارة.",
      "Soft Pass يمرر الفصل، وChange يبدل المشهد ويمحو أي اختيار معلق بلا حفظ سبب.",
      "مؤشر التناغم للمرح فقط، ويمكن إنهاء اللعبة في أي وقت بلا عقوبة.",
    ],
    stepsEn: [
      "Travel through five narrative crossroads, each with two safe paths.",
      "Both partners choose privately; individual choices are never shown.",
      "A match raises the for-fun harmony score; a mismatch takes a neutral bridge with no loss.",
      "Soft Pass skips a chapter, while Change replaces the scene and discards pending choices without storing a reason.",
      "Harmony is only for fun, and the game can end at any time without penalty.",
    ],
    noteAr: "كل نتيجة جماعية فقط وليست موافقة على تنفيذ شيء. Change وSoft Pass والإنهاء متاحة دائمًا بلا عقوبة.",
    noteEn: "Every result is aggregate only and never consent to perform anything. Change, Soft Pass, and ending are always penalty-free.",
  },
  the_vault: {
    titleAr: "الخزنة",
    titleEn: "The Vault",
    goalAr: "افتحوا ثلاثة أقفال بالتعاون باستخدام آليات الشفرة والنرد والاختيار السري.",
    goalEn: "Open three cooperative locks using code, dice, and private-choice mechanics.",
    stepsAr: [
      "في قفل الشفرة يرى كل طرف رقمين فقط من شفرة رباعية؛ شاركوا الأرقام بالكلام وأدخل كل طرف الشفرة كاملة.",
      "في قفل النرد يرمي السيرفر مرة لكل طرف، ويفتح مجموع 7 أو أكثر القفل؛ أي مجموع أقل يعيد المحاولة بلا خصم.",
      "في القفل الأخير يختار كل طرف Bronze أو Silver أو Gold في السر، ويفتح التطابق الخزنة.",
      "الأكواد والمفاتيح الفردية تُحذف بعد كل محاولة ولا تظهر للطرف الآخر.",
      "Change يبدأ محاولة بديلة ويمحو المعلق، وSoft Pass يتجاوز القفل بلا عقوبة، ويمكن إنهاء اللعبة دائمًا.",
    ],
    stepsEn: [
      "For the code lock, each partner sees two digits of a four-digit code; share them verbally and both submit the full code.",
      "For the dice lock, the server rolls once per partner; a total of seven or more opens it, while lower totals retry without penalty.",
      "For the final lock, both privately choose Bronze, Silver, or Gold; a match opens the Vault.",
      "Individual codes and keys are discarded after every attempt and never shown to the other partner.",
      "Change starts an alternative attempt and clears pending input; Soft Pass bypasses a lock without penalty, and the game can always end.",
    ],
    noteAr: "النجاح تعاوني بلا فائز فردي. لا توجد نتيجة تُعد موافقة على تنفيذ شيء، ولا عقوبة على Change أو Soft Pass.",
    noteEn: "Success is cooperative with no individual winner. No result is execution consent, and Change or Soft Pass never carries a penalty.",
  },
  midnight_heist: {
    titleAr: "سرقة منتصف الليل",
    titleEn: "Midnight Heist",
    goalAr: "أكملوا أربع مراحل ألغاز غير متماثلة بالتواصل وتبادل دوري المرشد والمنفّذ.",
    goalEn: "Complete four asymmetric puzzle stages by communicating and alternating Guide and Operative roles.",
    stepsAr: [
      "المهمة تضم أربع مراحل: الاستطلاع، الإشارة، شبكة الليزر، ثم الخروج.",
      "في كل مرحلة يرى المرشد وحده الدليل، بينما يرى المنفّذ خيارات التنفيذ من غير الإجابة.",
      "اشرحوا الدليل بالكلام من غير عرض الشاشة؛ تتبدل الأدوار تلقائيًا بعد كل مرحلة.",
      "الإجابة تُقارن على السيرفر ولا تدخل سجل النتائج؛ الحالة العامة تعرض حل/محاولة جديدة فقط.",
      "Change يولد لغزًا بديلًا وSoft Pass يتجاوز المرحلة بلا عقوبة، ويمكن إنهاء المهمة دائمًا.",
    ],
    stepsEn: [
      "The mission has four stages: Recon, Signal, Laser Grid, and Extraction.",
      "In each stage only the Guide sees the clue, while the Operative sees action options without the answer.",
      "Describe the clue aloud without showing the screen; roles alternate automatically after every stage.",
      "The server checks the answer without adding it to the result history; public state shows solved or retry only.",
      "Change generates another puzzle, Soft Pass skips a stage without penalty, and the mission can always end.",
    ],
    noteAr: "النتيجة تعاونية بلا فائز فردي، والنقاط للمرح فقط. لا يوجد حل أو نتيجة تُعد موافقة على تنفيذ شيء.",
    noteEn: "The result is cooperative with no individual winner, and points are only for fun. No solution or result is execution consent.",
  },
  lucky: {
    titleAr: "الحظ",
    titleEn: "Lucky",
    goalAr: "جولة قصيرة تعتمد على نتيجة عشوائية من الجوائز والتأثيرات المتاحة.",
    goalEn: "A short random-outcome round using the available rewards and modifiers.",
    stepsAr: [
      "ابدأ الجولة ليختار النظام النتيجة عشوائيًا.",
      "طبّق النتيجة على الجولة أو الرصيد حسب نوعها.",
      "بعدها ارجع للعبة الأساسية أو أنهِ الوضع.",
    ],
    stepsEn: [
      "Start the round and let the system choose an outcome.",
      "Apply the result to the current round or wallet when applicable.",
      "Then return to the main game or end the mode.",
    ],
  },
  scratch: {
    titleAr: "اكشط واكشف",
    titleEn: "Scratch",
    goalAr: "استخدم Scratch Token لكشف كارت مخفي تدريجيًا.",
    goalEn: "Spend a Scratch Token to progressively reveal a hidden card.",
    stepsAr: [
      "ابدأ الجولة لاستهلاك Scratch Token واحد.",
      "اكشط سطح الكارت بإصبعك حتى تصل نسبة الكشف المطلوبة.",
      "بعد الكشف الكامل يظهر الكارت ويمكن إنهاء الجولة أو العودة.",
    ],
    stepsEn: [
      "Start the round to spend one Scratch Token.",
      "Scratch across the card until the reveal threshold is reached.",
      "Once revealed, finish the round or return to the night.",
    ],
  },
};

export function gameHelpCopy(gameId: GameHelpId, lang: "ar" | "en") {
  const copy = GAME_HELP[gameId];
  return {
    title: lang === "ar" ? copy.titleAr : copy.titleEn,
    goal: lang === "ar" ? copy.goalAr : copy.goalEn,
    steps: lang === "ar" ? copy.stepsAr : copy.stepsEn,
    note: lang === "ar" ? copy.noteAr : copy.noteEn,
  };
}
