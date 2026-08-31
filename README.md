# Evening Embrace

المهمة: إنشاء المرحلة الأولى من لعبة زوجية خاصة للبالغين — AFTER HOURS

أنت تعمل الآن كـ:

Senior Product Designer

Senior UX/UI Designer

Senior Frontend Engineer

Game UX Designer

Supabase Architect

مهمتك هي بناء المرحلة الأولى فقط من تطبيق ألعاب زوجية خاص يحمل الاسم المبدئي:

AFTER HOURS

Just You Two

التطبيق مخصص لزوجين بالغين، ويجمع لاحقًا بين:

ألعاب لوحية شبيهة بـ Ludo

ألعاب أسئلة وتوقع إجابات الشريك

تحديات

نظام نقاط

عجلة حظ

Scratch Cards

Private Couple Deck

جوائز ومكافآت خاصة بالزوجين

لكن لا تقم ببناء الألعاب الكاملة الآن.

هذه المرحلة مخصصة لبناء الأساس الاحترافي للتطبيق، الهوية البصرية، تدفق بدء جلسة اللعب، ملف الزوجين، مستويات الجرأة، نظام الموافقة المتبادلة، والـGame Hub الذي سنبني فوقه الألعاب لاحقًا.

1. الهدف من المرحلة الأولى

يجب أن ننتهي من هذه المرحلة ولدينا تطبيق حقيقي قابل للتوسعة يحتوي على:

Landing / Welcome Screen.

Couple Setup.

إنشاء أو استكمال ملف الزوجين.

شاشة بدء Game Night.

اختيار مستوى اللعبة.

تحديد مدة اللعب.

نظام Preferences & Mutual Consent.

Game Hub رئيسي.

Preview للألعاب القادمة.

Wallet / Points structure.

Private Deck structure.

Navigation.

Design System كامل.

Data Model قابل للتوسع.

Mobile-first UX ممتاز.

لا تبنِ محرك Ludo أو Scratch Engine أو Wheel Engine الآن.

2. الفلسفة الرئيسية للتطبيق

التطبيق يجب ألا يبدو كتطبيق Dating أو تطبيق مبتذل.

نريد تجربة:

Premium

Mature

Private

Romantic

Playful

Mysterious

Elegant

Slightly provocative

Luxury night experience

الإحساس المطلوب:

تطبيق خاص جدًا لزوجين يعرفان بعضهما بالفعل، وليس شبكة اجتماعية أو تطبيق تعارف.

3. اللغة والاتجاه

التطبيق يجب أن يدعم من البداية:

العربية RTL

الإنجليزية LTR

لكن اجعل اللغة الافتراضية للنسخة الحالية:

العربية

يجب أن يعمل RTL بشكل صحيح في:

Cards

Buttons

Progress

Navigation

Dialogs

Icons

Forms

استخدم بنية i18n قابلة لإضافة الإنجليزية بسهولة لاحقًا.

4. الهوية البصرية

ابتكر Design System فاخر ومميز.

الألوان المقترحة

خلفية رئيسية:
Deep Black / Charcoal

مع درجات:

Deep Burgundy

Dark Wine

Rose Gold

Warm Champagne

Soft Ivory

تجنب:

الأحمر الصارخ

الوردي الطفولي

الألوان النيون المبالغ فيها

5. أسلوب الواجهة

استخدم:

Premium dark UI

Subtle glassmorphism

Smooth gradients

Soft borders

Slight blur

Elegant shadows

Large rounded cards

High-quality typography

Micro-interactions

Smooth transitions

يجب أن تكون الواجهة شديدة الجمال على الهاتف.

لا تستخدم Glassmorphism بشكل مبالغ فيه.

6. Typography

للعربية استخدم خطًا أنيقًا وحديثًا مناسبًا للتطبيقات.

يمكن استخدام:

Cairo

أو خط عربي احترافي مشابه إذا كان متوفرًا.

يجب أن يكون هناك Hierarchy واضح:

Hero headings

Screen headings

Card titles

Body

Captions

Score labels

Buttons

7. شاشة Welcome

أنشئ شاشة افتتاحية مبهرة.

تتضمن:

AFTER HOURS

وتحتها:

"ليلتكما. لعبتكما. قوانينكما."

أو صياغة عربية أنيقة مشابهة.

Visual مركزي تجريدي وليس صورة أشخاص.

يمكن أن يكون:

دائرتان متداخلتان

خطوط ضوئية

رمزان يمثلان شخصين

أوراق لعب مجردة

عناصر مرتبطة بالحظ واللعب

لكن بدون صور جنسية أو رسوم تشريحية.

CTA رئيسي:

"ابدأ ليلتكما"

CTA ثانوي:

"استكمال جلسة سابقة"

8. Age Gate

عند أول دخول فقط:

اعرض شاشة بسيطة وأنيقة تؤكد أن:

التطبيق مخصص للبالغين +18.

الاستخدام يتم بالتراضي بين الطرفين.

Checkbox:

"أؤكد أن المستخدمين بالغون وأن المشاركة اختيارية ومتبادلة."

زر:

"متابعة"

لا تجعل الصفحة تبدو قانونية أو مزعجة.

9. Couple Setup

أنشئ Flow لإعداد الزوجين.

Player 1

الاسم

Avatar اختياري

اختيار Emoji أو Icon

لون تعريفي بسيط داخل اللعبة

Player 2

نفس البيانات.

مثال:

Ahmed ❤️ Sara

يجب أن يتمكن المستخدم من تغيير الأسماء لاحقًا.

10. Couple Home Card

بعد الإعداد اعرض:

Ahmed ❤️ Sara

مع معلومات مختصرة مثل:

Tonight's Level:
🔥 Hot

Current Streak:
3 Nights

Couple Level:
Level 4

Total Games:
12

هذه البيانات يمكن أن تكون Mock Data في البداية إذا لم تكن متاحة.

لكن قم بتصميم الـData Model بحيث تكون حقيقية لاحقًا.

11. Start Game Night

أنشئ Flow باسم:

ابدأ ليلة جديدة

المرحلة الأولى:

اختيار مدة اللعبة

Quick — 15 دقيقة

Classic — 30 دقيقة

Long Night — 60 دقيقة

بدون حد

استخدم Cards وليس Dropdown.

12. اختيار مستوى الجرأة

ثلاث درجات أساسية:

🌹 Romantic

تجربة لطيفة:

ذكريات

أسئلة

تقارب

مجاملات

تحديات خفيفة

🔥 Hot

أكثر جرأة ومنافسة:

أسئلة خاصة

تحديات

Rewards

Private Cards

🖤 After Hours

المستوى الأعلى للزوجين.

يعتمد على:

Private Deck

Mutual Choices

Scratch Rewards

Custom Challenges

ضع Lock/Warning صغير عند أول استخدام فقط.

13. Mutual Preferences

هذه واحدة من أهم وظائف التطبيق.

أنشئ شاشة:

ما الذي يناسبكما الليلة؟

كل لاعب يحدد اختياراته بشكل خاص.

لكل Preference Card توجد الخيارات:

❤️ أرغب
🤔 ربما
❌ ليس الليلة

لا تعرض اختيارات اللاعب الأول للاعب الثاني أثناء عملية الاختيار.

بعد إنهاء اللاعبين:

يحسب النظام فقط:

Mutual Choices

أي عنصر حصل على:

❤️ + ❤️

أو أي Logic آمن نحدده لاحقًا.

العناصر التي يوجد عليها رفض ❌ من أي طرف يجب ألا تدخل Game Night الحالية.

14. Interaction Privacy

عند دخول Player 1 لاختيار Preferences:

اعرض:

"مرر الهاتف لأحمد"

ثم:

"اضغط عندما تكون مستعدًا"

بعد الانتهاء:

Screen Lock Transition

ثم:

"مرر الهاتف لسارة"

وهكذا.

لا يظهر اختيار الشخص السابق.

استخدم UX واضح لمنع مشاهدة الاختيارات بالخطأ.

15. Preference Categories

في المرحلة الأولى أنشئ Categories عامة وغير صريحة:

Romance

Questions

Challenges

Surprise

Private Rewards

Winner's Choice

Partner's Choice

Mystery

لا نحتاج محتوى جنسي تفصيلي الآن.

16. Game Night Hub

بعد إكمال Setup تظهر الشاشة الرئيسية للجلسة.

يجب أن تكون هذه من أجمل شاشات التطبيق.

في الأعلى:

Ahmed
0 pts

❤️ VS ❤️

Sara
0 pts

ثم:

Game Night Progress

مثلاً:

0 / 5 Rounds

17. Game Modes Preview

اعرض Cards للألعاب التالية:

🎲 Couple Board

"تقدما على اللوحة وافتحا مفاجآت الطريق."

Status:
Coming Next Phase

🧠 Know Me

"هل تعرف حقًا ما سيختاره شريكك؟"

Status:
Coming Next Phase

🎴 Scratch Night

"اكسب البطاقة… ثم اكشف جائزتك."

Status:
Coming Next Phase

🔥 Dare Battle

"تحديات ومخاطرة ونقاط."

Status:
Coming Next Phase

🎰 Lucky Night

"دع الحظ يقرر الجولة القادمة."

Status:
Coming Next Phase

18. Random Game Night

أضف CTA رئيسي:

ابدأ Game Night

وتحته:

"سنختار الألعاب والجولات والمفاجآت تلقائيًا."

لا تنفذ الألعاب نفسها في هذه المرحلة.

عند الضغط يمكن أن يذهب المستخدم إلى شاشة Placeholder احترافية تقول:

"Game Engine جاهز للمرحلة التالية."

لكن لا تترك زرًا ميتًا.

19. Game Economy

أنشئ البنية البصرية والمنطقية لأربع عملات داخل اللعبة:

❤️ Love Points

النقاط الأساسية.

🎴 Scratch Tokens

لفتح Scratch Cards.

👑 Command Tokens

لاستخدام Winner Privileges.

🔥 Fire Tokens

لفتح المحتوى والمراحل الأعلى.

اعرضها في Wallet Component صغير.

لا تجعلها تبدو مثل Cryptocurrency.

20. Private Deck

أنشئ صفحة:

Our Private Deck 🔐

الغرض:

الزوجان يستطيعان لاحقًا إنشاء بطاقاتهما الخاصة.

في هذه المرحلة نفذ:

قائمة البطاقات

Add Card

Edit

Delete

Active / Inactive

Category

Intensity Level

Mutual Approval status

حقول البطاقة:

title

short_description

category

intensity

created_by

player1_status

player2_status

active

created_at

لا نحتاج الآن إلى محتوى رسومي صريح.

استخدم Placeholder Icons أنيقة.

21. Approval Logic للـPrivate Deck

أي Card خاصة يجب ألا تدخل اللعبة إلا إذا:

player1_status = approved
AND
player2_status = approved

إذا رفض أحد الطرفين:

لا تدخل اللعبة.

إذا لم يحدد الطرف الآخر:

Status = Pending.

اعرض الحالات بوضوح:

Approved by Both
Pending Partner
Not Active Tonight

22. Navigation

Mobile Bottom Navigation:

Home
Game Night
Private Deck
Profile

استخدم Icons واضحة.

خلال جلسة Game Night يمكن إخفاء الـBottom Navigation واستبدالها بـGame Header.

23. Home Screen

يجب أن تحتوي على:

Greeting بسيط.

Couple Identity.

CTA كبير:

ابدأ ليلة جديدة

ثم:

Continue Game
إذا توجد جلسة غير مكتملة.

Cards:

Tonight

Couple Level

Last Game

Private Deck

Achievements Preview

لا تضع معلومات كثيرة جدًا.

24. Profile / Settings

أنشئ:

Couple names

Avatars

Default language

Sound toggle

Haptic toggle

Animation toggle

Privacy

Reset Game Data

لا تنفذ أي Delete خطير بدون Confirmation Dialog.

25. Privacy Philosophy

هذه نقطة مهمة جدًا.

التطبيق يجب أن يكون:

Private by Design.

لا توجد:

Social Feed

Friends

Public Profiles

Public Sharing

Leaderboards

كل شيء خاص بالزوجين.

26. قاعدة البيانات

إذا كان المشروع متصلًا بـSupabase، صمم Schema احترافي قابل للتوسع.

الجداول المقترحة:

couples

players

game_sessions

game_session_players

player_preferences

mutual_preferences

private_deck_cards

private_deck_approvals

player_wallets

game_transactions

achievements

couple_achievements

app_settings

لا تنشئ جداول عشوائية كثيرة إذا كان يمكن تبسيط النموذج.

27. Game Sessions

game_sessions يجب أن يدعم على الأقل:

id
couple_id
status
game_level
duration_mode
started_at
completed_at
current_round
total_rounds
winner_player_id
created_at

Status:

setup
active
paused
completed
cancelled

28. Future-ready architecture

نحن سنضيف في المراحل التالية:

Ludo / Board Engine

Question Engine

Answer Prediction

Scratch Engine

Scratch Gesture

Wheel of Fortune

Challenge Engine

Rewards Engine

Random Game Night Generator

لذلك لا تربط الواجهة الحالية بمنطق Hardcoded يصعب تغييره.

استخدم Modules وComponents قابلة لإعادة الاستخدام.

29. Components المطلوبة

أنشئ Reusable Components مثل:

CoupleHeader

PlayerBadge

ScoreDisplay

GameModeCard

LevelSelector

DurationSelector

PreferenceCard

PrivateModeScreen

PassPhoneScreen

WalletBar

RewardBadge

GameProgress

GameNightCard

PrivateDeckCard

ConfirmDialog

BottomNavigation

30. Animations

نريد Animations خفيفة مثل:

Card reveal

Button press

Page transitions

Score pulse

Selection feedback

Locked content

Player switch

تجنب الحركة المستمرة التي تزعج المستخدم.

احترم:

prefers-reduced-motion

31. Mobile First

التطبيق مصمم أساسًا للاستخدام على هاتف واحد بين الزوجين.

ركز على:

الاستخدام بيد واحدة

Buttons كبيرة

Text واضح

Touch targets مناسبة

عدم وجود Hover-dependent UX

تجربة ممتازة من 320px وما فوق

ثم حسّن Tablet/Desktop.

32. لا تنفذ في هذه المرحلة

مهم جدًا:

لا تبنِ الآن:

لعبة Ludo الكاملة

Scratch Canvas

Wheel Engine

Question Generator

AI Questions

Full Dare Library

Sexual illustrations

Payment system

Subscription system

Multiplayer Online

Chat

Push Notifications

هذه مراحل لاحقة.

33. جودة الكود

استخدم:

TypeScript

Clean Components

Clear Types

Reusable Hooks

Central game constants

No duplicated logic

Responsive design

Accessible controls

Proper loading states

Empty states

Error states

34. إذا كان هناك مشروع قائم

قبل تعديل أي شيء:

افحص بنية المشروع.

افحص Routing.

افحص Supabase.

افحص Existing Components.

لا تحذف أي عمل موجود بدون سبب.

أعد استخدام البنية الجيدة الموجودة.

35. المطلوب منك الآن

قم بتنفيذ المرحلة الأولى كاملة.

بعد الانتهاء لا تبدأ المرحلة الثانية.

ثم أرسل لي تقريرًا واضحًا يحتوي على:

ملخص ما تم تنفيذه.

جميع الصفحات والمسارات التي تم إنشاؤها.

جميع Components الرئيسية.

الجداول أو Migrations التي تم إنشاؤها.

الملفات الرئيسية التي تم تعديلها.

ما هو Mock وما هو متصل فعليًا بقاعدة البيانات.

كيفية عمل Couple Setup.

كيفية عمل Game Night Setup.

كيفية عمل Mutual Preferences.

كيفية عمل Private Deck.

حالة RTL والموبايل.

أي مشاكل أو Technical Debt.

ما الذي تقترح أن تكون عليه المرحلة التالية.

توقف بعد التقرير ولا تبدأ تنفيذ أي Game Engine حتى أراجع المرحلة الأولى.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/614bc710-8942-4792-9dda-58afec05aa6f).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
