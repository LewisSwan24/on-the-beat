// The app in Simplified Chinese: each English line, exactly as a page has it, and what is said instead. {0} and {1} hold
// places for what changes. The wristband's own words (NOT NOW, READY, FACE, SIDE) stay in English: its screen has no
// Chinese, and a guide must name what the screen shows.

const CARDS_AND_HOME = {
  'SAY HI :)': '打个招呼 :)', 'SAY HI:)': '打个招呼 :)', 'SAY HI': '打个招呼',
  'FIRST SONG?': '第一首歌？', 'FIRST SONG': '第一首歌',
  "LET'S DANCE!": '来跳舞！', "LET'S DANCE": '来跳舞',
  "LET'S GUESS!": '来猜题！', "LET'S GUESS": '来猜题',
  "LET'S FINISH": '聊完了',
  'Ready?': '准备好了吗？', 'Tap to meet': '点一下', 'new mates': '认识新朋友',
  'Tap to break': '点一下', 'the ice': '打破冷场', 'Tap to find': '点一下', 'the floor': '找到舞池',
  'Tap to test': '点一下', 'what you know': '考考自己',
  'Find blue wristbands': '找蓝色手环', 'to meet new mates': '认识新朋友',
  'Find blue screens': '找蓝色屏幕', '& wristbands to meet': '或蓝色手环',
  'Icebreaker: what would': '破冰题：今晚', 'be the opening track?': '第一首会唱什么？',
  'Dance or strike a pose': '跳一段，或摆个姿势', 'to your fav {0}’s piece!': '配上你最爱的 {0} 的歌！',
  'Answer, then find': '答完题', 'a teammate': '去找队友',
  'No questions': '没有题目', 'here': '这里', 'tonight': '今晚',
  "no quiz here tonight: LET'S GUESS needs this venue's questions.": '今晚这里没有题目：“来猜题”需要这个场馆的题库。',
  'Done talking?': '聊完了吗？', 'Tap to end it': '点一下', 'kindly': '好好道别',
  'tap again to cancel': '再点一下取消', 'tap to see why': '点一下看原因', 'tap to open': '点一下打开', 'tap to arm': '点一下开始',
  'TAP A CARD TO ARM': '点一张卡片开始', 'OPEN {0}': '打开“{0}”', 'Open {0}': '打开“{0}”',
  "WHO'S NEAR": '谁在附近', 'POCKET IT': '收进口袋', "THAT'S MY PICK": '就选这首', 'THE FLOOR': '去舞池', 'FIND A TEAMMATE': '找队友',
  'TONIGHT': '今晚', 'NOT NOW': '先隐身', 'BACK TO TONIGHT': '回到今晚',
  'DOORS': '入场', 'SUPPORT': '暖场', 'BREAK': '休息', 'HEADLINE': '主秀', 'AFTER': '散场',
  'DOORS OPEN': '已开门', 'SUPPORT ACT': '暖场中', 'no times yet': '还没有时间表',
  'DOORS · open at {0}': '入场 · {0} 开门', 'DOORS OPEN · support in {0}': '已开门 · {0}后暖场',
  'SUPPORT ACT · break in {0}': '暖场中 · {0}后休息', 'BREAK · headline in {0}': '休息 · {0}后主秀',
  'HEADLINE · {0}, on now': '主秀 · {0} 正在台上', 'AFTER · lights up, last calls': '散场 · 灯亮了，最后告别',
  '{0#} min': '{0} 分钟', '{0#} h': '{0} 小时', '{0#} h {1#} min': '{0} 小时 {1} 分钟', '{0} · {1#}': '{0} · {1}', 'the headline': '主秀',
  'FROM THE VENUE · {0}': '场馆通知 · {0}', 'Put the notice away': '收起通知',
  'pair': '配对', 'OFF': '已关机', 'OFFLINE': '离线', 'Pair a wristband': '配对手环', 'Your wristband': '你的手环', 'Your wristband, {0}': '你的手环，{0}',
  'How this works': '怎么玩', 'someone waved': '有人挥手',
  'SEE NEARBY': '看看附近', "I'M HERE": '我就在这里', 'add the act': '补上演出者', 'add the times': '补上时间',
  "You're {0} from {1}. Wrong place?": '你离 {1} 有 {0}。是不是选错地方了？',
  'Back': '返回', 'More options': '更多选项', 'Close': '关闭', 'Cancel': '取消', 'Got it': '知道了', 'Done': '好了', 'OK': '好', 'Not now': '先不用',
};

const WAY_IN = {
  'ON THE BEAT!': 'ON THE BEAT!', 'Your companion to discover music friends': '陪你在现场认识同好', 'tap to start': '点一下开始',
  'before we start': '开始之前', "Four promises, then we're in.": '四个承诺，说完就进场。',
  'Nobody sees where you are.': '没有人能看到你在哪。',
  'only that you’re near — and never closer than an area, like "near the bar". Your wristband shows a colour, never your name.': '别人只知道你在附近，最细也只到一片区域，比如“吧台附近”。手环只亮颜色，从不显示名字。',
  'No name and no photo until you both say yes.': '双方都同意之前，没有名字也没有照片。',
  'until then you’re just someone near the bar.': '在那之前，你只是“吧台附近的某个人”。',
  'One tap makes you invisible.': '点一下就能隐身。', 'and it stays off until you turn it back on.': '一直隐身，直到你自己打开。',
  'If someone declines, you never see each other again tonight.': '如果有人拒绝，今晚你们不会再看到对方。',
  'no notification either way. deniable, both sides.': '两边都不会收到通知，谁都不尴尬。',
  'your first name': '你的名字', 'Your first name': '你的名字',
  'what a match calls you. nobody sees it until you both say yes.': '配对成功后对方这样叫你。双方都同意之前没人看得到。',
  "I'M IN": '进场',
  'Where are you tonight?': '今晚你在哪？', 'FIND ME': '帮我定位', 'finding where you are…': '正在定位…',
  "Can't find you — pick from the list.": '定位不到，请从列表里选。', 'venue or act': '场馆或演出者', 'Search venues and acts': '搜索场馆和演出者',
  "Can't find that one.": '没找到这个。', 'Add it, and the next person here finds it.': '加进来，下一个人就能找到了。',
  'NOT HERE? ADD IT': '没有？加一个', "finding tonight's shows…": '正在找今晚的演出…', "THAT'S THE ONE": '就是这里',
  'not this one': '不是这个', "I'm not at a show": '我不在演出现场', 'no problem. the app sits quiet until you are at one.': '没关系，等你到了现场再用。',
  'Which venue is it?': '是哪个场馆？', "the venue's name": '场馆名字', "The venue's name": '场馆名字',
  "who's playing (optional)": '谁在演出（可不填）', 'Who is playing, optional': '谁在演出，可不填', 'Is it one of these?': '是不是这几个之一？', 'MAKE IT': '创建',
  'made here tonight': '今晚有人创建', 'doors {0}': '{0} 开门', 'tonight · {0}': '今晚 · {0}',
  'Doors {0} · Support {1} · Headline {2}': '入场 {0} · 暖场 {1} · 主秀 {2}',
  'someone here already said that.': '已经有人填过了。', "that's three venues from here tonight — join one.": '今晚这里已经建了三个场馆，加入其中一个吧。',
  'too many venues tonight — pick one from the list.': '今晚场馆太多了，请从列表里选。', 'that venue is listed already.': '这个场馆已经在列表里了。',
  "that didn't read right — try fewer words.": '没看懂，换短一点的说法试试。', "something's wrong here": '这里有错',
  'thanks — if someone else says so too, it clears.': '谢谢。再有一个人这么说，就会清掉。',
  'which part? if someone else here says so too, it clears.': '哪一项？再有一个人这么说，就会清掉。',
  'the venue: {0}': '场馆：{0}', 'the act: {0}': '演出者：{0}', 'This venue': '这个场馆',
  'made by people here tonight. the first to say each thing has it.': '由今晚在场的人填写，每一项以第一个人填的为准。', 'two people saying so clears it.': '两个人都这么说就会清掉。',
  "who's playing": '谁在演出', 'Who is playing': '谁在演出', 'Doors': '入场', 'Support': '暖场', 'Break': '休息', 'Headline': '主秀', 'End': '结束', 'SAVE': '保存', 'Doors time': '入场时间', 'Support time': '暖场时间', 'Break time': '休息时间', 'Headline time': '主秀时间', 'End time': '结束时间',
  'What should a match call you?': '配对后怎么称呼你？', 'nobody sees it until you both say yes.': '双方都同意之前没人看得到。',
  'a first name is plenty. you can change it on Tonight.': '写个名字就够了，在“今晚”页面随时能改。', "THAT'S ME": '就叫这个',
  'four promises. they hold all night.': '四个承诺，整晚有效。',
  'Four cards. SAY HI waves at someone near. FIRST SONG? guesses the opener. LET’S DANCE! puts a clip or a pose on the floor. LET’S GUESS! is tonight’s quiz.': '四张卡片。打个招呼：向附近的人挥手。第一首歌：猜开场曲。来跳舞：把一段视频或一个姿势放进舞池。来猜题：今晚的问答。',
  'A match needs you both: a wave waved back, a pick liked both ways, a dance danced back, a team-up both ways. Only then a name, and where to meet. Up to four can meet as one: a newcomer joins only if everyone says yes.': '配对要双方都愿意：互相挥手、互相喜欢对方选的歌、互相回舞、互相组队。之后才有名字和见面地点。最多四个人可以一起见面，新来的人要所有人同意才能加入。',
  'Hold the face button on your wristband to go invisible. Hold its side button to come back.': '长按手环正面按键隐身，长按侧面按键恢复。',
  'Press the side button to see your card, and again to change it. Your phone follows.': '按侧键看当前卡片，再按就换一张，手机会跟着变。',
  'Someone waving shows on your wristband: press its face to see, and hold its side to wave back.': '有人挥手时手环会提示：按正面查看，长按侧面挥回去。',
  'Your wristband pulses its colour on the beat. It hears loudness only, and records and sends nothing.': '手环会跟着节拍闪烁。它只听音量大小，不录音，也不发送任何声音。',
  'Your wristband, step by step': '手环使用步骤',
};

const PEOPLE = {
  'in this room': '在这个场子里', 'near the bar': '在吧台附近', 'by the stage': '在舞台边', 'somewhere out the back': '在后场某处',
  'Someone in this room': '场子里的某个人', 'Someone near the bar': '吧台附近的某个人', 'Someone by the stage': '舞台边的某个人', 'Someone somewhere out the back': '后场的某个人',
  'someone in this room': '场子里的某个人', 'someone near the bar': '吧台附近的某个人', 'someone by the stage': '舞台边的某个人', 'someone somewhere out the back': '后场的某个人',
  'Someone from the floor': '舞池里的某个人', 'someone from the floor': '舞池里的某个人', '{0} waved at you': '{0}向你挥手了', '{0} danced back to you': '{0}给你回了一段舞',
  'show this': '亮出这个', 'Blue means hello': '蓝色就是你好', 'Blue means hello.': '蓝色就是你好。', "Nobody's saying hi yet.": '还没有人打招呼。',
  "You're the first. That's usually how it starts.": '你是第一个。通常都是这样开始的。',
  '{0#} other saying hi near you': '附近还有 {0} 人在打招呼', '{0#} others saying hi near you': '附近还有 {0} 人在打招呼',
  'other saying hi near you': '人在附近打招呼', 'others saying hi near you': '人在附近打招呼',
  'This keeps the screen bright.': '屏幕会一直亮着。', 'Stop saying hi': '不打招呼了',
  'Your wristband is your light.': '手环就是你的灯。', 'Phone away. Blue means hello.': '手机可以收起来了。蓝色就是你好。',
  'Saying hi near you': '附近在打招呼的人', 'No signal in here.': '这里没有信号。', "Saved. It'll sync when you're out.": '已保存，有信号后会同步。',
  'nobody is named until you both say yes.': '双方都同意之前没有名字。', "When someone near you shows blue, they'll be here.": '附近有人亮蓝灯时，就会出现在这里。',
  "Waved — they'll be told": '已挥手，会告诉对方', 'WAVED': '已挥手', 'WAVE BACK': '挥回去', 'WAVE': '挥手',
  'Someone near you waved.': '附近有人向你挥手。', "SEE WHO'S NEAR": '看看是谁',
  'What should the opening track be?': '第一首应该唱什么？', 'type any track': '输入任意歌名', 'Your opening track': '你选的开场曲',
  "from tonight's set list": '今晚的歌单里', 'nobody sees your name — only the track.': '没人看到你的名字，只看到歌名。',
  'the opener was': '开场曲是', 'You called it.': '你猜对了。', 'You called it!': '你猜对了！', 'Not this time.': '这次没猜中。',
  'nobody else here did.': '这里没有别人猜中。', '{0#} more here did too.': '这里还有 {0} 人也猜中了。', 'nobody here called it.': '这里没人猜中。', '{0#} here called it.': '这里有 {0} 人猜中。',
  'The opener was {0}. You called it!': '开场曲是 {0}。你猜对了！', 'The opener was {0}.': '开场曲是 {0}。', 'the opener was {0} — you called it': '开场曲是 {0}，你猜对了', 'the opener was {0}': '开场曲是 {0}',
  'What everyone wants first': '大家最想先听的', 'like a track, not a face — and you can take it back.': '喜欢的是歌，不是脸，随时可以收回。',
  'your pick': '你的选择', 'CHANGE': '修改', "you haven't picked yet — add yours": '你还没选，来加一首', 'No picks on the wall yet.': '墙上还没有歌。',
  'When someone here picks a track, it shows up — the track, never the person.': '有人选歌后会出现在这里，只有歌名，没有人名。',
  'CALLED IT': '猜中了', 'You liked this': '你喜欢这首', 'LIKED': '已喜欢', 'LIKE': '喜欢',
  "The camera's off.": '相机没有打开。', 'The camera’s off.': '相机没有打开。',
  'allow the camera for this page to dance or pose. nothing is sent until you send it.': '允许这个页面使用相机才能跳舞或摆姿势。你点发送之前，什么都不会发出去。',
  'TRY AGAIN': '再试一次', 'VIDEO': '视频', 'PHOTO': '照片', 'Video or photo': '视频或照片', 'tap for another': '点一下换一个', 'Pose: {0} Tap for another.': '姿势：{0}点一下换一个。',
  'this phone could not take the photo.': '这部手机拍不了照片。', 'this phone could not take the photo. try the video.': '这部手机拍不了照片，试试视频。',
  'hold it…': '别动…', 'one pose, straight back to them.': '一个姿势，直接发给对方。', 'one pose. three seconds to get ready.': '一个姿势，有三秒准备时间。',
  "this phone can't record video. take a photo instead.": '这部手机录不了视频，改拍照片吧。', 'hold the phone still': '手机拿稳',
  'five seconds, straight back to them.': '五秒，直接发给对方。', 'five seconds. no sound needed.': '五秒，不需要声音。', 'Take a photo in three seconds': '三秒后拍照', 'Record five seconds': '录五秒',
  'your pose': '你的姿势', 'Your pose': '你的姿势', '5 seconds · looping': '5 秒 · 循环播放', 'Your five seconds, looping': '你的五秒，循环播放',
  'SEND IT BACK': '回给对方', 'SEND TO THE FLOOR': '发到舞池', 'Not this one': '不选这个', 'Just for me': '只留给自己', 'Take another': '重拍', 'Record again': '重录',
  'on now': '正在演出', 'Tonight': '今晚', 'The floor': '舞池', 'five seconds each, or a pose. no sound needed.': '每人五秒，或一个姿势，不需要声音。',
  "The floor's empty.": '舞池还是空的。', 'Five seconds of you, or one pose, gets it going.': '来五秒，或一个姿势，把气氛带起来。',
  'you · on the floor for an hour': '你 · 在舞池里留一小时', 'Your pose, on the floor': '你的姿势，在舞池里', 'Your five seconds, on the floor': '你的五秒，在舞池里',
  'danced back to you': '给你回舞了', 'you danced back': '你已回舞', 'dance back and they see yours. no names either way.': '你回舞后对方就能看到，双方都没有名字。',
  'DANCE BACK': '回一段舞', 'five seconds or a pose, straight back to them.': '五秒或一个姿势，直接发给对方。', 
  'Air guitar, as loud as it looks.': '空气吉他，越用力越好。', 'Phone torch up, like the encore.': '举起手机灯，像在等安可。', 'Make a heart with your hands.': '用手比个心。',
  'Point at the stage like it owes you money.': '指着舞台，像它欠你钱。', 'Side on, eyes on the stage.': '侧身，眼睛看舞台。', 'Your best album-cover stare.': '来一个专辑封面的眼神。', 'Both arms up for the chorus.': '副歌到了，双手举高。', 'Sunglasses on. Indoors. At night.': '戴上墨镜。在室内。在晚上。',
  'that photo is too big to send. try another.': '照片太大发不出去，换一张试试。', 'that one is too big to send. try again, a little stiller.': '视频太大发不出去，拿稳一点再录一次。',
  'sent. only they see it — no names either way.': '已发送。只有对方看得到，双方都没有名字。', 'sent. it stays on the floor for an hour.': '已发送。会在舞池里留一小时。', 'kept on this phone. nobody else sees it.': '已存在这部手机里，别人看不到。',
  "that didn't go. they may have left, or gone quiet.": '没有发出去。对方可能已离开或隐身。', 'one at a time. give it a few seconds before the next clip.': '一次发一个，过几秒再发下一段。',
  'question {0#} of {1#}': '第 {0} 题，共 {1} 题', 'Right!': '答对了！', 'Not this one.': '不是这个。', 'NEXT QUESTION': '下一题', 'FIND A TEAMMATE · {0}': '找队友 · {0}',
  'No quiz here tonight.': '今晚这里没有问答。', "LET'S GUESS needs tonight's questions, and this venue has none.": '“来猜题”需要今晚的题目，这个场馆没有。',
  'You got {0}.': '你答对了 {0}。', 'Now find a teammate: someone else here who finished. Nobody sees your answers, only your score.': '去找个队友吧：同样答完题的人。没人看得到你的答案，只看得到分数。',
  'Saved. It’ll check when you’re back.': '已保存，有信号后再核对。', 'Checking…': '核对中…', 'LOCK IT IN': '就选这个', 'nobody sees your answers. only your score, once you finish.': '没人看得到你的答案，答完后只显示分数。',
  'Find a teammate': '找队友', 'a team-up both ways is a match — then a name, and where to meet.': '互相组队就算配对成功，之后会有名字和见面地点。',
  'you got {0}. a team-up both ways is a match — then a name, and where to meet.': '你答对了 {0}。互相组队就算配对成功，之后会有名字和见面地点。',
  'Nobody else has finished yet.': '还没有别人答完。', "Stay armed and they'll show up here.": '保持开启，答完的人会出现在这里。', 'You asked to team up': '你已邀请组队', 'ASKED': '已邀请', 'TEAM UP?': '组队？',
};

const MEETING = {
  'Look for a wristband or phone showing': '找一找显示这个数字的手环或手机', 'no wristband? hold this screen up: theirs shows the same number.': '没有手环？把这个屏幕举起来，对方也显示同样的数字。',
  'You both said yes.': '你们都同意了。', 'You all said yes.': '你们都同意了。', '{0} is in this meeting too.': '{0} 也在这次见面里。', '{0} are in this meeting too.': '{0} 也在这次见面里。', '{0} and {1} are in this meeting too.': '{0!} 和 {1!} 也在这次见面里。',
  'you': '你', 'not picked yet': '还没选', 'pick one ›': '选一首 ›', 'no pick yet': '还没选', 'Meet {0}.': '见面地点：{0}。',
  "by the merch stand — it's the quietest corner": '周边摊旁边，那里最安静', 'at the end of the bar, by the water': '吧台尽头，饮水处旁', 'by the cloakroom': '衣帽间旁', 'by the merch stand': '周边摊旁边', 'at the end of the bar': '吧台尽头', 'by the door': '门口',
  'by the merch stand on your level': '你那一层的周边摊旁', 'at the bar nearest your gate': '离你入口最近的吧台', 'by the food stalls on your concourse': '你那层走廊的小吃摊旁', 'by the food stalls': '小吃摊旁',
  'ON MY WAY': '我这就过去', 'on your way. {0} has the same hint.': '出发吧。{0} 收到的提示和你一样。', '{0#} of {1#}': '{1} 题中 {0} 题',
  'met at {0}, {1}': '{0} 在{1}认识', 'met at {0}': '{0} 认识', 'WE FOUND EACH OTHER': '我们找到对方了', "found on your side. they won't know unless they say so too.": '你这边已确认。对方也确认之前不会知道。', 'you found each other at {0}': '你们在 {0} 找到了对方',
  'Keep after tonight': '今晚之后继续联系', 'Only if you both do.': '双方都选才算数。', 'you both kept it': '你们都选了保留', 'SAVE TO CONTACTS': '存到通讯录', 'Save {0} to your contacts': '把 {0} 存到通讯录',
  "kept on your side. they won't know unless they keep it too.": '你这边已保留。对方也保留之前不会知道。', 'kept on your side.': '你这边已保留。',
  'How should they reach you?': '对方怎么联系你？', 'only shared if you both keep. nothing is sent otherwise.': '双方都保留才会分享，否则什么都不发。', '@handle, number, anything': '微信号、电话，什么都行', 'How they can reach you': '你的联系方式', 'KEEP IT': '保留',
  'saved as a contact card. open it to add them.': '已存为名片，打开它就能添加。', "couldn't make the card. their contact is still here.": '名片没做成，联系方式还在这里。',
  'Where are you?': '你在哪？', 'Only the people you met see this, and it goes once you have found each other.': '只有和你配对的人看得到，找到对方后就会消失。',
  "I'm by the stage": '我在舞台边', "I'm at the bar": '我在吧台', "Can't see you: phone up": '没看到你，举一下手机', 'Five minutes late': '晚五分钟到', 'say where you are': '说说你在哪', 'SEND': '发送',
  'HOLD IT UP': '举起来', 'tap anywhere to put it down': '点任意位置收起', 'Meeting number {0}. tap anywhere to put it down': '见面号码 {0}。点任意位置收起',
  'Let someone join you?': '让一个人加入你们吗？', 'YES, THEY CAN JOIN': '可以，欢迎加入', 'NO': '不', 'YES': '是', 'you all meet under the same number, at the same spot.': '大家用同一个号码，在同一个地方见面。', 'they are not told who said no.': '对方不会知道是谁拒绝的。',
  '{0} said yes to them on {1}. They join only if everyone in your meeting says yes.': '{0} 在“{1}”里同意了对方。你们所有人都同意，对方才能加入。', 'Someone in your meeting': '你们当中有人',
  '{0}. you all meet under the same number, at the same spot.': '{0}。大家用同一个号码，在同一个地方见面。',
  'they are already meeting someone. the others there are asked about you: if everyone says yes, you meet them all.': '对方正在和别人见面。我们会问其他人：都同意的话，你们就一起见。', 'not this time: that meeting stays as it is.': '这次不行，他们那边保持不变。',
  'you leave this meeting; the others go on.': '你离开这次见面，其他人继续。', '{0} headed off. the rest of you go on.': '{0} 先走了，你们继续。',
  'end a meeting kindly. they get a thank-you, and the choice to say not yet.': '好好结束一次见面。对方会收到一句感谢，也可以选择再聊一会。', 'nobody to finish with yet. once you meet someone, they show up here.': '还没有可以结束的见面。认识人之后会出现在这里。',
  'asked. waiting for {0}…': '已发出，等 {0} 回应…', '{0} would like to keep talking a little longer. you can ask again in a couple of minutes.': '{0} 还想再聊一会，过几分钟可以再问。', 'finished. enjoy the show.': '已结束。好好享受演出。', '{0} finished too. enjoy the show.': '{0} 也结束了。好好享受演出。',
  'Thanks for connecting!': '很高兴认识你！', 'Finish with a high five, a wave or a quick “enjoy the show”.': '击个掌、挥挥手，或者说一句“玩得开心”。', '{0} is heading off': '{0} 要先走了', 'FINISH': '结束', 'NOT YET': '再聊会',
  '{0#} met · {1#} kept': '认识 {0} 人 · 保留 {1} 人', 'Keep anyone?': '想保留谁吗？', 'only if you both do. nothing is shared otherwise.': '双方都选才算数，否则什么都不分享。', "nobody to keep tonight — that's fine too.": '今晚没有要保留的人，这样也很好。',
  'BOTH KEPT': '双方保留', 'KEPT': '已保留', 'KEEP': '保留', "the night's still on — this fills up as you go.": '夜还没结束，这里会慢慢填满。', 'kept from other nights': '其他夜晚保留的人', 'Matches call you {0}': '配对的人叫你 {0}', 'Matches call you': '配对的人叫你', 'lights up': '灯亮了', 'someone': '某个人',
  '{0} · arrived at {1} for {2}': '{0} · 到了 {1}，来看 {2}', '{0} · arrived at {1}': '{0} · 到了 {1}', '{0} · started saying hi': '{0} · 开始打招呼', '{0} · picked {1}': '{0} · 选了 {1}',
  '{0} · sent a pose to the floor': '{0} · 发了一个姿势到舞池', '{0} · sent five seconds to the floor': '{0} · 发了五秒到舞池', '{0} · said hi to {1}': '{0} · 和 {1} 打了招呼', '{0} · met {1}': '{0} · 见到了 {1}',
  '{0} · matched with {1} over {2}': '{0} · 因为 {2} 和 {1} 配对', '{0} · matched with {1}': '{0} · 和 {1} 配对', '{0} · danced with {1}': '{0} · 和 {1} 跳了舞', '{0} · teamed up with {1}': '{0} · 和 {1} 组队', '{0} · lights up': '{0} · 灯亮了',
  '{0} · the venue said: {1}': '{0} · 场馆通知：{1!}', '{0} · the venue closed {1} for tonight': '{0} · 场馆今晚关闭了“{1}”', '{0} · the opener was {1} — you called it': '{0} · 开场曲是 {1}，你猜对了', '{0} · the opener was {1}': '{0} · 开场曲是 {1}',
  'From the venue: {0}': '场馆通知：{0!}', 'The times are back as listed.': '时间恢复为原来的安排。', 'The venue moved the times: {0}.': '场馆调整了时间：{0}。',
  'you both said yes — it’s on Tonight.': '你们都同意了，可以在“今晚”里看到。',
};

const QUIET_AND_SAFE = {
  "You're invisible.": '你已隐身。', 'Nothing is broadcasting.': '没有在发送任何东西。', 'Your wristband is dark too. Hold its side button to come back.': '手环也熄灭了。长按侧键恢复。', 'TURN BACK ON': '重新打开',
  'Block someone': '屏蔽某人', 'Report something': '举报', "I've left the venue": '我已离开场馆', 'Leaving…': '正在离开…', 'You’ll be taken out as soon as there’s signal.': '一有信号就会把你移出。', 'Taking you out of the room.': '正在把你移出房间。',
  'Left the venue?': '离开场馆了？', 'your wristband lets go and nobody here sees you. you can come back in tonight.': '手环会解除配对，这里没人再看到你。今晚还可以回来。', 'I’ve left': '我走了',
  'Block': '屏蔽', 'Report': '举报', 'they are never told either way.': '无论怎样对方都不会知道。',
  'Block them for tonight?': '今晚屏蔽对方？', 'you won’t see each other again tonight. they aren’t told.': '今晚你们不会再看到对方，对方不会知道。', 'Block for tonight': '今晚屏蔽', 'okay. you won’t see each other again tonight.': '好的，今晚你们不会再看到对方。',
  'blocked. they can’t see you for the rest of tonight.': '已屏蔽，今晚对方都看不到你。', 'blocked.': '已屏蔽。', 'nobody you’ve met tonight. you can block anyone from their card, any time.': '今晚还没认识人。随时可以在对方的卡片上屏蔽。',
  'Report something else': '举报其他事情', 'goes to the venue team, with the time and the room.': '会发给场馆团队，附上时间和区域。', 'reported. the venue team has it.': '已举报，场馆团队收到了。', 'No venue team on the app here': '这里没有场馆团队使用这个应用',
  'nobody at this venue reads reports tonight. for anything urgent, find staff or security in person. blocking still works.': '今晚这里没人看举报。有急事请直接找工作人员或保安。屏蔽仍然有效。',
  'Something else': '其他事情', 'not about anyone here — something the team should know.': '不是关于某个人，而是团队应该知道的事。', 'a few words for the venue team (optional)': '给场馆团队写几句（可不填）', 'A few words for the venue team, optional': '给场馆团队写几句，可不填', 'SEND REPORT': '发送举报',
  'too many reports just now. please tell a member of staff.': '刚刚举报太多了，请直接告诉工作人员。',
  'Not connected — try again': '没有连接，请重试', 'The night is over. See you at the next one.': '今晚结束了，下次见。',
  'Armed from your wristband: {0}': '手环已开启：{0}', 'Your wristband turned your card off': '手环关掉了你的卡片', 'Visible again, from your wristband': '已从手环恢复可见', 'Back on, from your wristband: {0}': '已从手环恢复：{0}',
  'You were away a while, so your card went off.': '你离开了一会，卡片已关闭。', 'That didn’t go through — tap again': '没有成功，请再点一次', 'Something changed — check and tap again.': '情况有变，看一下再点。', 'The venue closed {0} for tonight.': '场馆今晚关闭了“{0}”。', 'NOT YOU? UNPAIR': '不是你？解除配对',
};

const WRISTBAND = {
  'Got a wristband?': '有手环吗？', 'The four letters on your wristband': '手环上的四个字母', 'no wristband — use my phone': '没有手环，用手机', 'new to the wristband?': '第一次用手环？', 'PAIR': '配对', 'SCAN IT INSTEAD': '改为扫码', 'pairing…': '配对中…',
  'Scan your wristband': '扫描手环', 'Hold it a hand’s width from the camera.': '离相机一掌远。', 'opening the camera…': '正在打开相机…', 'looking for the code on its screen.': '正在找屏幕上的二维码。', 'that’s a code, but not a wristband’s.': '这是二维码，但不是手环的。',
  'allow the camera for this page, or type the letters instead.': '允许这个页面使用相机，或改为输入字母。', 'a page on plain http can’t use it. type the letters instead.': 'http 页面不能使用相机，请改为输入字母。', 'type the letters instead': '改为输入字母',
  'Does your wristband show {0}?': '你的手环显示 {0} 吗？', 'Only say yes if it’s on the wristband you’re holding.': '确认是你手上的手环再选“是”。', 'my wristband shows {0}.': '我的手环显示 {0}。', 'it shows something else, or nothing.': '显示的是别的，或什么都没有。',
  'Paired. It’s your light tonight.': '配对成功，今晚它就是你的灯。', 'That’s not this wristband.': '不是这个手环。', 'No answer in time. Try again.': '超时没有回应，请重试。', 'That wristband said no. Pair the one on your own wrist.': '那个手环拒绝了。请配对你手上的那个。',
  'Someone else is pairing that wristband. If it’s yours, hold its face button to turn them away, then pair it again.': '有人正在配对那个手环。如果它是你的，长按正面按键拒绝，再重新配对。', 'Update this wristband’s firmware.': '请更新这个手环的固件。', 'That’s not a wristband here. Check the letters.': '这里没有这个手环，检查一下字母。', 'Too many tries. Wait a moment, then scan it instead.': '尝试太多次了，稍等一下再改用扫码。',
  'Your wristband restarted or went away. Pair it again.': '手环重启或断开了，请重新配对。', 'Unpaired on the wristband. Your phone is your light again.': '手环已解除配对，手机重新成为你的灯。', 'unpaired. your phone is your light again.': '已解除配对，手机重新成为你的灯。',
  'HOW TO USE IT': '怎么用', 'what you need tonight first; the rest folded below.': '先看今晚要用的，其余折叠在下面。', 'PAIR AGAIN': '重新配对', 'it has been away a while. show its letters and pair it again.': '它断开一阵子了。让它显示字母，再配对一次。',
  'TEST THE LIGHT': '测试灯光', 'it flashes white for two seconds, and chirps unless its sound is off or it is in NOT NOW.': '闪白光两秒并发出提示音，除非声音已关或处于 NOT NOW。', 'watch your wrist.': '看看你的手腕。',
  'SOUND: ON': '声音：开', 'tap for light only.': '点一下只留灯光。', 'SOUND: OFF': '声音：关', 'light only. tap to hear it again.': '只有灯光，点一下恢复声音。', 'your wristband will chirp again.': '手环会重新发出提示音。', 'your wristband will only light up.': '手环只会亮灯。',
  'BEAT: ON': '节拍：开', 'your card pulses with the music. tap to keep it still.': '灯光跟着音乐闪，点一下保持不动。', 'BEAT: OFF': '节拍：关', 'your card stays still, its microphone off. tap to pulse again.': '灯光不闪，麦克风已关。点一下重新跟着节拍。', 'your wristband will pulse with the music.': '手环会跟着音乐闪。', 'your wristband will stay still.': '手环会保持不动。',
  'UNPAIR': '解除配对', 'it forgets you, and shows new letters.': '它会忘记你，并显示新的字母。', '{0#}% battery': '电量 {0}%', '{0#}% battery · not connected right now': '电量 {0}% · 暂未连接', 'not connected right now': '暂未连接', 'OFFLINE — away for a while': '离线，断开一阵子了',
  'turned off. its power button turns it on.': '已关机，按电源键开机。', 'Hold both buttons on your wristband for 3 seconds to turn it off, so it does not drain in a bag. Its power button turns it on.': '同时按住两个按键 3 秒关机，放包里就不耗电。按电源键开机。',
  'Your wristband is at {0}%.': '手环电量 {0}%。', 'It will dim itself to make the rest last.': '它会自动变暗来省电。', 'Keep going': '继续用', 'DIM IT': '调暗', 'half brightness — still readable across a dark room.': '亮度减半，黑暗里依然看得清。', 'dimmed. still bright enough to read across the room.': '已调暗，隔着场子也看得清。',
  'USE MY PHONE INSTEAD': '改用手机', 'the phone is the light for the rest of the night.': '今晚剩下的时间手机就是灯。', 'The beacon uses the screen. {0}% left.': '亮灯会用到屏幕，电量还剩 {0}%。', 'you can keep it bright — it just costs you.': '可以保持最亮，只是更耗电。', 'Keep it bright': '保持最亮', 'still readable across a dark room, about half the drain.': '黑暗里依然看得清，耗电约减半。',
};

// The wristband guide. The words its screen shows are kept as they are.
const GUIDE = {
  'All night, this is all you need': '整晚只要记住这些', 'Your card': '你的卡片', 'Going quiet': '隐身', 'Meeting someone': '见面', 'Any time': '任何时候',
  'your card': '你的卡片', 'a number': '一个数字', 'four letters': '四个字母', 'your score': '你的分数', 'its setup code': '设置二维码', 'its area': '所在区域',
  'shows your card. each press after steps HI, SONG, DANCE, GUESS, OFF, COMING, FINISH, GET HELP, UNPAIR.': '显示当前卡片。再按依次是 HI、SONG、DANCE、GUESS、OFF、COMING、FINISH、GET HELP、UNPAIR。',
  'sends the one shown. or stop pressing: it sends after three seconds.': '发送当前显示的卡片。或停止按键，三秒后自动发送。', 'then the whole screen lights in its colour, and your phone follows.': '整个屏幕会亮起卡片的颜色，手机也会跟着变。',
  'NOT NOW: dark at once, and off everyone’s lists.': 'NOT NOW：立刻熄灭，从所有人的列表里消失。', 'back, on the card you had.': '恢复到之前的卡片。', 'a match: find the wrist that shows the same number.': '配对成功：去找显示同一个数字的手腕。', 'stops the blinking, and nothing else.': '停止闪烁，不做别的。',
  'we found each other. touching the two bands says it too.': '我们找到对方了。两个手环碰一下也可以。', 'waves back. so does raising your wrist and waving.': '挥回去。抬起手腕挥一挥也行。', 'wakes the screen for six seconds.': '点亮屏幕六秒。', 'held together for three seconds: off. POWER turns it on.': '同时按住三秒关机，按 POWER 开机。',
  'Turning it on, and Wi-Fi': '开机和 Wi-Fi', 'Pairing': '配对', 'Every screen, button by button': '每个屏幕的按键说明', 'Lights and sounds': '灯光和声音', 'When you meet': '见面时', 'When something is wrong': '出问题时',
  'a minute with the real buttons. nobody can see you while you practise.': '用真的按键练一分钟，练习时没人看得到你。', 'SKIP PRACTICE': '跳过练习', 'skip this one': '跳过这步', 'GOT IT': '知道了', 'DONE': '完成', "we'll check this once your wristband is back.": '手环连上后再检查这一步。',
  '1. Wake it': '1. 点亮它', '2. Change your card': '2. 换卡片', '3. Go invisible': '3. 隐身', '4. Come back': '4. 恢复', '5. Meeting someone': '5. 见面', 'Wake it': '点亮它', 'Change your card': '换卡片', 'Go invisible': '隐身', 'Come back': '恢复',
  'press FACE.': '按 FACE。', 'it lights for six seconds.': '会亮六秒。', 'IT LIT UP': '亮了', 'check it is on: press POWER. or find it with': '检查是否开机：按 POWER。或者用这个找到它：', 'press SIDE: it shows your card. press again for the next. then stop.': '按 SIDE 显示卡片，再按换下一张，然后停下。', 'three seconds later it sends, and says SET.': '三秒后自动发送，并显示 SET。',
  'hold FACE for a second and a half.': '按住 FACE 一秒半。', 'it goes dark, with a low sound. you are NOT NOW.': '它会熄灭并发出低音，你就是 NOT NOW 状态。', 'hold SIDE.': '按住 SIDE。', 'it comes back on the card you had.': '会恢复到之前的卡片。', 'nothing to press yet.': '现在不用按。',
  'when you both say yes, both wristbands show the same number and blink. any key answers the blink. find each other, then hold SIDE. it counts when you both have.': '双方都同意后，两个手环显示同一个数字并闪烁。按任意键停止闪烁。找到对方后按住 SIDE，双方都按了才算数。', "That's it": '就这些', 'how to use it is under your wristband, any time.': '随时可以在手环菜单里查看用法。', 'PRACTISE AGAIN': '再练一次',
  'Turn it on.': '开机。', 'press POWER once. it lights and looks for Wi-Fi. charge it on any USB-C cable; it runs on the cable too.': '按一下 POWER，它会亮起并寻找 Wi-Fi。任何 USB-C 线都能充电，插着线也能用。',
  'What it needs.': '它需要什么。', 'a Wi-Fi it can reach on its own: 2.4 GHz, with a password or open, and no sign-in page. a phone hotspot works (set it to 2.4 GHz if the phone asks: hotspot → AP band). a school, hotel or café sign-in Wi-Fi does not.': '一个它自己能连上的 Wi-Fi：2.4 GHz，有密码或开放，没有登录页。手机热点可以（手机询问时设为 2.4 GHz）。学校、酒店、咖啡馆那种要登录的不行。',
  'If it says NO WI-FI.': '如果显示 NO WI-FI。', 'it knows no network that is near. hold SIDE until it changes. it becomes a Wi-Fi of its own and shows a code, its name (OTB- and four letters) and its password in two halves of five.': '附近没有它认识的网络。按住 SIDE 直到画面变化。它会变成一个 Wi-Fi，显示二维码、名字（OTB- 加四个字母）和分成两段的密码。',
  'Join it from a phone.': '用手机连上它。', 'scan the code with the camera, or pick OTB-… in Wi-Fi settings and type the password from its face. its page opens by itself; if not, open 192.168.4.1. use a different phone from the hotspot, or turn the hotspot off first: most phones cannot be a hotspot and join another Wi-Fi at once.': '用相机扫码，或在 Wi-Fi 设置里选 OTB-… 并输入屏幕上的密码。设置页会自动打开；没有的话打开 192.168.4.1。请用另一部手机，或先关掉热点：大多数手机不能一边开热点一边连别的 Wi-Fi。',
  'Pick the network.': '选择网络。', 'or type its name if it is not in the list (a hotspot that is off is not there), type its password, and press SAVE AND RESTART. it says SAVED and starts again. your phone goes back to its own Wi-Fi.': '不在列表里就直接输入名字（没开的热点不会出现），输入密码，按 SAVE AND RESTART。它显示 SAVED 后重启，你的手机会回到原来的 Wi-Fi。',
  'Turn the hotspot back on.': '重新打开热点。', 'within about fifteen seconds it is on it and shows four letters: ready to pair.': '大约十五秒内它会连上并显示四个字母，可以配对了。', 'It remembers.': '它会记住。', 'it keeps the last three networks set on it, and the one it was built with, and joins the newest one it can hear. lent to a friend and set up on their hotspot, it still finds yours when it comes back. a fourth forgets the oldest.': '它记得最近设置的三个网络和出厂那个，会连上能找到的最新一个。借给朋友用过热点后，拿回来还能找到你的。设置第四个会忘掉最旧的。',
  'Leaving setup.': '退出设置。', 'press either button: nothing changes. ten minutes with nobody on its page leaves it too.': '按任意键退出，什么都不会改变。十分钟没人打开设置页也会退出。',
  'Four letters.': '四个字母。', 'a wristband nobody has claimed shows four letters under a code. never I, L or O.': '没有主人的手环会在二维码下显示四个字母，不会有 I、L 或 O。', 'Put them in.': '输入它们。', 'type them on the pair screen, or SCAN IT INSTEAD, or point the phone camera at its code.': '在配对页输入，或改为扫码，或直接用手机相机对准二维码。',
  'Check the number.': '核对数字。', 'it shows a two-digit number over ON YOUR PHONE?, and the phone asks if your wristband shows it. look at your own wrist, and press YES only if it does. it flashes white once: paired.': '手环显示一个两位数和 ON YOUR PHONE?，手机会问你的手环是不是这个数字。看看自己的手腕，一致再选“是”。闪一下白光就配对好了。',
  'Not yours?': '不是你的？', 'NO, or no answer within a minute, and it shows new letters.': '选“不”，或一分钟不回应，它会换一组新字母。', 'A number you did not ask for.': '突然出现的数字。', 'someone typed your letters. hold FACE for a second and a half on it: it is turned away and new letters come up.': '有人输入了你的字母。按住 FACE 一秒半就能拒绝，并换上新字母。',
  'Asking, and being asked': '发出询问和回答询问', 'A line under your card': '卡片下方的小字', 'Setting up and pairing': '设置和配对', 'Off, and when something is wrong': '关机和异常', 'nothing to press: do what it says': '不用按键，照屏幕说的做', 'nothing else here': '没有别的操作',
  'Almost everywhere: FACE wakes it, and FACE held is NOT NOW. Below is only what else the buttons do.': '几乎所有画面：按 FACE 点亮，按住 FACE 是 NOT NOW。下面只列其他操作。', 'On any screen, FACE and SIDE held together for three seconds turns it off. POWER turns it on.': '在任何画面同时按住 FACE 和 SIDE 三秒关机，按 POWER 开机。',
  'wakes it': '点亮屏幕', 'Wi-Fi setup': '进入 Wi-Fi 设置', 'leaves setup, nothing changed': '退出设置，不做更改', 'the same': '同上', 'nothing: it starts again by itself': '不用按，它会自己重启', 'says PAIR ON YOUR PHONE': '显示 PAIR ON YOUR PHONE', 'turns the check away': '拒绝这次核对', 'the first card again': '回到第一张卡片', 'asks UNPAIR?': '询问 UNPAIR?', 'calls it off': '取消',
  'unpairs: new letters on the band, and your phone is told': '解除配对：手环换新字母，手机会收到通知', 'wakes it for six seconds': '点亮六秒', 'NOT NOW: dark at once': 'NOT NOW：立刻熄灭', 'shows your card; each press after steps HI, SONG, DANCE, GUESS, OFF, COMING, FINISH, GET HELP, UNPAIR (COMING only while you have someone to find, FINISH only while a meeting is yours to finish, GET HELP only where the venue has a team); three seconds after the last it sends': '显示卡片；再按依次是 HI、SONG、DANCE、GUESS、OFF、COMING、FINISH、GET HELP、UNPAIR（有人要见时才有 COMING，有见面可结束时才有 FINISH，场馆有团队时才有 GET HELP）；停下三秒后发送', 'as a press': '和按一下相同', 'the next card': '下一张卡片', 'sends this one now': '立刻发送这张', 'starts a new choice': '重新选择',
  'shows NOT NOW and its battery': '显示 NOT NOW 和电量', 'shows the card it comes back on, then steps': '显示将恢复的卡片，再按切换', 'comes back, on the card you had': '恢复到之前的卡片', 'as on READY: shows your card, then steps': '和 READY 一样：显示卡片，再按切换', 'comes back on this card': '用这张卡片恢复', 'stops the blinking, and nothing else': '停止闪烁，不做别的', 'opens the chooser': '打开卡片选择', 'we found each other': '我们找到对方了',
  'waves back to the newest; so does raising your wrist and waving': '挥回给最新的一位；抬起手腕挥一挥也行', 'FINISH: GET HELP or UNPAIR next. FINISH?: calls it off': 'FINISH：下一项是 GET HELP 或 UNPAIR。FINISH?：取消', 'FINISH: asks FINISH? at once. FINISH?: asks your match to finish the meeting: SENDING, then ASKED': 'FINISH：立刻询问 FINISH?。FINISH?：请对方结束见面，先显示 SENDING，再显示 ASKED', 'not yet: your match is told, and it does not go NOT NOW': '再聊会：会告诉对方，不会进入 NOT NOW', 'only wakes it': '只点亮屏幕', 'yes: the meeting is finished for you both': '好：你们的见面结束了',
  'nothing: it is not the Wi-Fi. wait.': '不用按：不是 Wi-Fi 的问题，等一下。', 'a hold under way: at the end of the bar FACE alone goes NOT NOW, FACE and SIDE together turn it off. let go early and nothing happens': '正在长按：进度条走完后，只按 FACE 是 NOT NOW，FACE 和 SIDE 一起是关机。提前松开什么都不会发生', 'it is turning off': '正在关机', 'on its cable it charges and stays on: unplug it, then hold FACE and SIDE again': '插着线会充电并保持开机：拔掉线，再同时按住 FACE 和 SIDE', 'lights it. a marker is left in the room, not worn': '点亮它。定位标记放在场内，不是戴的',
  'any key going down': '按下任意键', 'a hold that sends: coming back, waving back, found, a finish': '长按发送：恢复、挥回去、找到对方、结束', 'SET, a YES, TEST THE LIGHT, ASKED, TOLD, a meeting finished': 'SET、确认、测试灯光、ASKED、TOLD、见面结束', 'CHANGED, a check that ended without YES, or not yet to your FINISH': 'CHANGED、核对没有通过、对方说再聊会', 'NOT SENT': 'NOT SENT', 'the pairing check: the number to look for; or your match asks to finish': '配对核对：要找的数字；或对方想结束见面', 'a meeting: the number blinks until a key answers': '见面：数字闪烁，直到你按键', 'orange: out of reach, battery at 15% and 5%, waiting after a restart, away, unpaired': '橙色：信号断开、电量 15% 和 5%、重启后等待、离开、解除配对', 'someone waved at you': '有人向你挥手', 'you both found each other': '你们找到了对方', 'you called the first song': '你猜中了第一首歌', 'your raised wave: waving back from SOMEONE WAVED': '抬手挥舞：在 SOMEONE WAVED 画面挥回去', 'your two wristbands knocked together on the meeting number': '显示见面号码时两个手环碰一下', "a LET'S GUESS answer you got right": '猜题答对', "a LET'S GUESS answer you got wrong": '猜题答错',
  'your colour while SAY HI is armed': '开启“打个招呼”时的颜色', 'your colour while FIRST SONG? is armed': '开启“第一首歌”时的颜色', "your colour while LET'S DANCE! is armed": '开启“来跳舞”时的颜色', "your colour while LET'S GUESS! is armed": '开启“来猜题”时的颜色', 'half bright': '半亮', 'battery at 15% or less': '电量 15% 或更低', ' — battery at 15% or less': '：电量 15% 或更低', 'white once': '白光一次', "— paired, TEST THE LIGHT, or a wrong LET'S GUESS answer": '：配对成功、测试灯光，或猜题答错', 'red three times': '红光三次', '— CHANGED: something moved first': '：CHANGED，情况先变了', 'orange twice': '橙光两次', '— NOT SENT: it could not reach ON THE BEAT': '：NOT SENT，连不上 ON THE BEAT', "LET'S GUESS's colour twice": '猜题的颜色两次', "— a LET'S GUESS answer you got right": '：猜题答对', 'green twice': '绿光两次', '— your match asks to finish, or a meeting finished': '：对方想结束见面，或见面已结束', '— battery at 15% or less': '：电量 15% 或更低',
  'when you both say yes, both wristbands show the same number and blink.': '双方都同意后，两个手环显示同一个数字并闪烁。', 'any key answers the blink.': '按任意键停止闪烁。', 'find each other at the spot your phone shows.': '去手机上显示的地点找对方。', 'hold SIDE once you have. it counts when you both have; until then yours says FOUND: WAITING.': '找到后按住 SIDE。双方都按了才算数，之前你的手环显示 FOUND: WAITING。', 'or knock your two wristbands together on the number: that counts as found for both of you.': '或在显示号码时把两个手环碰一下，双方都算找到了。', 'in a meeting of three or four, one hold counts for all of it; found plays once everyone has.': '三四个人见面时，按一次就算对所有人确认；所有人都确认后会响起提示音。', 'a meeting number lasts fifteen minutes.': '见面号码有效十五分钟。',
  'it can hear none of the networks it knows.': '找不到它认识的网络。', 'turn your hotspot on and wait fifteen seconds. new place or new phone: hold SIDE and set it up.': '打开热点等十五秒。换了地方或手机：按住 SIDE 重新设置。', 'NO WI-FI right after you saved': '刚保存就显示 NO WI-FI', 'the name or password was not right, or the network is 5 GHz.': '名字或密码不对，或者网络是 5 GHz。', 'hold SIDE and set it up again. type the name exactly. set the hotspot to 2.4 GHz.': '按住 SIDE 重新设置，名字要完全一致，热点设为 2.4 GHz。', 'your hotspot is not in the setup list': '设置列表里没有你的热点', 'it is off, or 5 GHz.': '热点没开，或是 5 GHz。', 'type its name instead. set it to 2.4 GHz.': '直接输入名字，并设为 2.4 GHz。', 'the setup page does not open': '设置页打不开', 'the phone left its Wi-Fi, or no page popped up.': '手机断开了它的 Wi-Fi，或没有弹出页面。', 'join OTB-… again and open 192.168.4.1.': '重新连接 OTB-…，打开 192.168.4.1。', 'the hotspot turned itself off during setup': '设置时热点自己关了', 'the phone cannot be a hotspot and join another Wi-Fi at once.': '手机不能一边开热点一边连别的 Wi-Fi。', 'set it up from another phone, then turn the hotspot on.': '用另一部手机设置，再打开热点。', 'NO SIGNAL or NO RELAY, orange': '橙色的 NO SIGNAL 或 NO RELAY', 'it is on Wi-Fi but cannot reach ON THE BEAT.': '连上了 Wi-Fi，但连不上 ON THE BEAT。', 'nothing: it catches up by itself. check the hotspot has data.': '不用管，会自己恢复。检查热点有没有流量。', 'the service restarted and waits for its owner.': '服务重启了，在等主人。', 'open the app, or turn it off.': '打开应用，或把它关机。', 'you are not in a room, or it was away a while.': '你不在房间里，或它断开一阵子了。', 'open the app. PAIR AGAIN under your wristband if it asks.': '打开应用。需要的话在手环菜单里重新配对。', 'four letters on a wristband that was yours': '你的手环又显示四个字母', 'it was unpaired, or set up again.': '它被解除配对，或重新设置过。', 'pair it again.': '重新配对。', 'it does not light': '不亮', 'asleep, flat or off.': '休眠、没电或关机。', 'press FACE. charge it. press POWER. TEST THE LIGHT under your wristband finds it.': '按 FACE、充电、按 POWER。手环菜单里的“测试灯光”能帮你找到它。', 'battery at 15% or less.': '电量 15% 或更低。', 'charge it.': '充电。', 'a number you did not ask for': '突然出现的数字', 'someone typed your letters.': '有人输入了你的字母。', 'hold FACE for a second and a half on it.': '按住 FACE 一秒半。', 'any': '任意键',
};

const SETTINGS_AND_POSTER = {
  'Settings': '设置', 'only on this phone. nobody else sees them.': '只影响这部手机，别人看不到。', 'Language': '语言', 'the wristband itself speaks English.': '手环屏幕只有英文。',
  'Text size': '文字大小', 'Normal': '标准', 'Large': '大', 'Larger': '特大', 'Stronger contrast': '增强对比度', 'brighter small print and clearer edges.': '小字更亮，边框更清楚。',
  'Less movement': '减少动画', 'nothing pulses, slides or types itself out.': '不闪烁、不滑动、不逐字出现。', 'Phone buzzes': '手机震动', 'for a wave, a match and a word from the venue.': '有人挥手、配对成功或场馆通知时震动。',
  'language, text size, contrast and movement.': '语言、文字大小、对比度和动画。',
  'Press its face button. Scan what it shows, or type the four letters. It will show a number to check.': '按一下正面按键，扫描它显示的二维码，或输入四个字母。之后它会显示一个数字让你核对。',
  'check your wrist…': '看看你的手腕…', 'letters only — no I, L or O, so nothing looks like something else.': '只有字母，没有 I、L、O，避免看错。',
  'Scan the code': '扫描二维码', 'it opens in your browser. nothing to install, no account.': '在浏览器里打开，不用安装，也不用注册。', 'Pick a card': '选一张卡片', 'one at a time, and change it whenever you like.': '一次一张，随时可以换。', 'Match both ways': '双方都同意才配对',
  'wave at someone near': '向附近的人挥手', 'guess the opening song': '猜开场曲', 'a clip or a pose on the floor': '把一段舞或一个姿势放进舞池', "tonight's quiz, then team up": '今晚的问答，然后组队',
  'Got a wristband? Pair it, and it lights in your card’s colour.': '有手环？配对后会亮起你卡片的颜色。', 'NOT NOW hides you from everyone, any time.': '点“先隐身”，随时对所有人隐身。', 'scan to play': '扫码开始',
  'Which venue is this poster for?': '这张海报是哪个场馆的？', 'That venue is not on tonight’s list.': '这个场馆不在今晚的列表里。', 'reconnecting…': '正在重新连接…',
};

const HELP_AND_STAFF = {
  'Get help from the venue team': '请场馆团队帮忙', 'someone from the team comes to you. nobody else here sees it.': '团队会派人来找你，这里没有别人看得到。',
  'Should someone come to you?': '要请人过来吗？', 'the team sees your words and the area you are in, never your name. in an emergency, call the emergency number first.': '团队会看到你写的话和你所在的区域，看不到名字。紧急情况请先拨打急救或报警电话。',
  'where you are and what is wrong (optional)': '你在哪、怎么了（可不填）', 'ASK THEM TO COME': '请他们过来', 'CHANGE THE WORDS': '修改内容',
  'the venue team has been asked. stay where people can see you.': '已通知场馆团队。请待在有人看得到的地方。', 'You asked for help': '你已求助', 'the venue team has it. add where you are if you can.': '场馆团队已收到。方便的话补充你在哪。',
  'Someone is on the way': '有人正赶过来', 'the venue team is coming to you.': '场馆团队正在过来。', "I'M OK NOW": '我没事了', 'good. the team knows you are ok.': '好的，团队知道你没事了。',
  'The venue team is on the way to you.': '场馆团队正在来找你。', 'The venue team marked your ask as dealt with. Ask again any time.': '场馆团队已处理你的求助，随时可以再求助。', 'The venue team has an answer for you.': '场馆工作人员有回复给你。',
  'I want out of this': '我想马上离开', 'blocks them, ends the meeting and hides you, all at once. they are not told.': '一次完成屏蔽、结束见面和隐身，对方不会收到通知。',
  'done. they can’t see you, and nobody else can either until you turn back on.': '好了。对方看不到你，在你重新打开之前别人也看不到。', 'GET HELP': '求助',
  "You're off the app tonight.": '今晚你不能再使用。', 'The venue team took you off after a report. Nobody here sees you, and your cards stay off.': '场馆团队收到举报后把你移出了。这里没人看得到你，卡片也会一直关闭。', 'If you think it is a mistake, talk to a member of staff.': '如果你觉得弄错了，请找工作人员。',

  'Staff': '工作人员', 'Venue': '场馆', 'Passcode': '口令', 'SIGN IN': '登录', 'SIGNING IN…': '登录中…', 'SIGN OUT': '退出', 'live': '已连接', 'signing in…': '登录中…', "the venue's show id": '场馆编号',
  'Reports from people at your venue, as they come in. Names, contacts and who reported are never shown.': '实时显示场馆内的举报。从不显示名字、联系方式和举报人。',
  'Not being saved': '没有在保存',
  '{0#} open · live': '{0} 条未处理 · 已连接', '{0#} open · reconnecting…': '{0} 条未处理 · 正在重新连接…', 'signing in… · live': '登录中… · 已连接', 'signing in… · reconnecting…': '登录中… · 正在重新连接…',
  'This venue has no staff page yet.': '这个场馆还没有工作人员页面。', 'That passcode is not right.': '口令不对。', 'Too many tries. Wait a minute, then try again.': '尝试太多次了，过一分钟再试。', 'Signed out: it is a new night, or the passcode was changed. Enter the passcode again.': '已退出：新的一晚开始了，或口令改了。请重新输入。',
  'This page could not sign in. Reload it and try again.': '无法登录，请刷新后重试。', 'The relay is full right now. Try again in a minute.': '服务器满了，过一分钟再试。', 'Signed out. Enter the passcode again.': '已退出，请重新输入口令。', 'Not connected yet. Try again in a moment.': '还没连上，稍后再试。',
  'Turning on…': '正在打开…', 'Notifications on for this device.': '这台设备已打开通知。', 'NOTIFY THIS DEVICE': '在这台设备上通知', 'To get notifications on iPhone: Share, then Add to Home Screen, and open Staff from there.': '在 iPhone 上接收通知：点“分享”，选“添加到主屏幕”，再从那里打开。', "Notifications are blocked for this page. Allow them in the browser's settings to get them here.": '这个页面的通知被禁止了，请在浏览器设置里允许。', "This browser can't show notifications. Keep this page open to hear new reports.": '这个浏览器不支持通知。请保持页面打开。', "This browser's notifications can't be used here.": '这里无法使用这个浏览器的通知。',
  'Tap anywhere to hear new reports.': '点一下页面任意位置，之后有新举报会响。', 'No reports tonight.': '今晚没有举报。', 'HANDLED': '已处理', 'REOPEN': '重新打开',
  'About someone · {0} · reported once by 1 person': '关于某人 · {0} · 被 1 人举报 1 次', 'About someone · {0} · reported {1#} times by 1 person': '关于某人 · {0} · 被 1 人举报 {1} 次', 'About someone · {0} · reported {1#} times by {2#} people': '关于某人 · {0} · 被 {2} 人举报 {1} 次',
  'now: left · then {0} · reporter was {1}': '现在：已离开 · 当时{0} · 举报人当时{1}', 'now {0} · then {1} · reporter was {2}': '现在{0} · 当时{1} · 举报人当时{2}', 'now: left · reporter was {0}': '现在：已离开 · 举报人当时{0}', 'now {0} · reporter was {1}': '现在{0} · 举报人当时{1}', 'reporter was {0}': '举报人当时{0}', 'now {0}': '现在{0}',
  'Someone needs help': '有人求助', 'Their phone is out of reach now. They may still be here.': '对方的手机现在联系不上，但人可能还在这里。', 'last {0}': '最后{0}', 'asked from {0}': '求助时{0}', 'They were told at {0#} that someone is on the way.': '已在 {0} 告诉对方有人过去。', 'Their screen says they asked. Look for them there.': '对方屏幕显示已求助，请去那里找。', 'ON THE WAY': '正在过去', 'NOT COMING AFTER ALL': '不过去了',
  'TAKE OFF THE APP': '移出应用', 'LET THEM BACK ON': '恢复使用', 'TAKE THEM OFF': '确定移出', 'They go dark, leave their meetings and are told the venue did it. They are not told who reported.': '对方会隐身、离开所有见面，并得知是场馆决定的，但不会知道是谁举报。', 'Take them off the app for tonight?': '今晚把对方移出应用？',
  'Tonight in numbers': '今晚的数字', 'Here now': '现在在场', 'Matched': '已配对', 'Found each other': '已找到对方', 'under 5': '不到 5', 'People, not names. A count under 5 is never shown as a number.': '只有人数，没有名字。少于 5 人时不显示具体数字。',
  'Tell everyone here': '通知所有人', 'A short line every phone at the venue sees: a delay, a closed exit, the last train.': '场馆内每部手机都会看到的一句话：延迟、出口关闭、末班车。', 'On every phone:': '每部手机上：', 'since {0#}': '从 {0} 开始', 'at {0#}': '{0}', 'TAKE DOWN': '撤下', 'The notice': '通知内容', 'SEND TO EVERY PHONE': '发到每部手机', 'SEND INSTEAD': '改发这条', 'One went out just now. Try again in {0#} s.': '刚刚发过一条，{0} 秒后再试。',
  'Notices for later': '定时通知', 'Write it now, and it goes to every phone at its time. Up to six wait at once.': '现在写好，到时间自动发到每部手机。最多同时排六条。', 'The notice for later': '定时通知内容', 'When it goes out': '发送时间', 'PLAN IT': '排上', 'REMOVE': '删除', 'That one was not kept. Six can wait at once, each within 12 hours.': '这条没有保存。最多六条，都要在 12 小时内。',
  "Tonight's cards": '今晚的卡片', 'All open. Close one the night has no room for.': '全部开放。不适合今晚的可以关掉。', 'Closed at {0#}. Phones lay out only the open ones.': '{0} 关闭。手机只显示开放的卡片。', 'no quiz tonight': '今晚没有题目', 'closed tonight': '今晚关闭', 'open': '开放', 'OPEN': '开放', 'CLOSE': '关闭', 'CLOSE IT': '确定关闭', 'Whoever shows it goes off.': '正在用它的人会被关掉。',
  'Show times': '演出时间', 'As listed. Move them if the night runs late.': '按原定时间。晚了就调整。', 'Moved at {0#}. Every phone shows these.': '{0} 调整过，每部手机显示这些时间。', 'SAVE TIMES': '保存时间', 'UNDO': '撤销', 'BACK AS LISTED': '恢复原定时间', 'Each time has to come after the one above it.': '每个时间都要晚于上一个。', 'Times moved. Every phone shows them.': '时间已调整，每部手机都会显示。',
  'Another screen moved the times at {0#}. SAVE TIMES puts these instead; UNDO shows theirs.': '另一台设备在 {0} 调整了时间。“保存时间”用这里的，“撤销”看对方的。', 'Another screen put the times back as listed. SAVE TIMES puts these instead; UNDO shows theirs.': '另一台设备恢复了原定时间。“保存时间”用这里的，“撤销”看对方的。',
  'First song': '第一首歌', "When the headline's first song starts, name it here. Every phone at the venue sees the answer.": '主秀第一首歌开始时，在这里填歌名。每部手机都会看到答案。', 'Named:': '已公布：', 'TAKE BACK': '收回', 'or type the track': '或输入歌名', 'The first song': '第一首歌', 'Every phone sees': '每部手机会看到', ', and the wristbands of whoever called it go off.': '，猜中的人手环会响。', 'SAY IT': '公布', 'NAME IT': '填写', 'NAME IT INSTEAD': '改成这首',
  'Headline is 20 minutes late': '主秀晚 20 分钟开始', 'Free water at every bar': '每个吧台都有免费饮用水', 'Please keep the exits clear': '请不要堵住出口', 'Last drinks in 15 minutes': '15 分钟后停止供应酒水', 'The cloakroom closes in 30 minutes': '衣帽间 30 分钟后关闭',
};
for (const t of ['Headline is 20 minutes late', 'Free water at every bar', 'Please keep the exits clear', 'Last drinks in 15 minutes', 'The cloakroom closes in 30 minutes']) {
  HELP_AND_STAFF['From the venue: ' + t] = '场馆通知：' + HELP_AND_STAFF[t];
  HELP_AND_STAFF['{0#} · the venue said: ' + t] = '{0} · 场馆通知：' + HELP_AND_STAFF[t];
}

const PLANS = {
  'When and where': '时间和地点', 'now': '现在', 'at {0#}': '{0}', 'at the break · {0#}': '休息时 · {0}', 'after the show · {0#}': '散场后 · {0}', 'in {0#} min': '{0} 分钟后',
  'CHANGE IT': '改一下', 'LEAVE IT': '不改了', 'when': '时间', 'where': '地点', 'ASK THEM': '问问对方', 'it changes once they say yes. nobody has to say why.': '对方同意后才会改，谁都不用解释原因。',
  '{0} would rather meet:': '{0} 更想这样见面：', 'YES, THAT WORKS': '可以', 'KEEP IT AS IT IS': '保持不变', 'you asked for this. waiting for a yes:': '你提出了修改，等对方同意：', 'TAKE IT BACK': '收回',
  'the number comes back two minutes before.': '见面前两分钟号码会重新亮起。', '{0} asks to meet at another time or place.': '{0} 想换个时间或地点见面。', 'Agreed: now, {0}.': '说好了：现在，{0}。', 'Agreed: at {0#}, {1}.': '说好了：{0}，{1}。', 'They would rather keep the time and place as they are.': '对方更想保持原来的时间和地点。', 'SEE IT': '看看',
  'How will they spot you?': '对方怎么认出你？', 'they see this until you have found each other.': '找到对方之后，他们就看不到了。', 'red cap, green jacket…': '红帽子、绿外套…', 'saved. they can see it now.': '已保存，对方现在看得到。', 'taken back.': '已收回。', 'Look for': '找',
  'Not sure what to say?': '不知道说什么？', 'they see the same question.': '对方看到的是同一个问题。', 'ANOTHER ONE': '换一个',
  'How did you end up at this show?': '你怎么会来看这场演出？', 'What was the last concert you went to?': '你上次看的演唱会是哪场？', 'Which song do you hope they play?': '你最希望他们唱哪首？', 'Who would you bring if you had one more ticket?': '多一张票的话，你会带谁来？', 'Do you go to the front, or stay by the bar?': '你喜欢挤到前排，还是待在吧台边？', 'What did you listen to on the way here?': '来的路上你在听什么？',
  'Why that song first?': '为什么选那首开场？', 'Which song would you end the night on?': '你会用哪首歌收尾？', 'Which song do you always skip?': '哪首歌你每次都跳过？', 'What was the first song of theirs you heard?': '你听的第一首他们的歌是哪首？', 'Which song is better live than recorded?': '哪首歌现场比录音好听？',
  'Who taught you that move?': '那个动作是谁教你的？', 'Which song gets you dancing every time?': '哪首歌一响你就想跳舞？', 'Do you dance at home when nobody is looking?': '没人的时候你会在家跳舞吗？', 'What was the best crowd you ever danced in?': '你跳得最尽兴的一次现场是哪次？',
  'Which question got you?': '哪道题难住你了？', 'Did you guess, or did you know?': '你是猜的，还是真知道？', 'What is one thing about them that should be in the quiz?': '你觉得哪件关于他们的事该放进题目？', 'How long have you been a fan?': '你喜欢他们多久了？',
};

const SHOWING = {
  'show it for': '亮多久', 'until I stop': '一直亮着', 'puts itself away at {0#}': '{0} 自动收起', 'Your time is up, so your card put itself away.': '时间到了，卡片已自动收起。',
  '{0#} people have this on now': '现在有 {0} 人开着这张', 'TAKE BACK': '收回', 'Take your wave back': '收回你的挥手', 'Take your ask back': '收回你的邀请',
};

const BAND_NEWS = {
  'wakes the screen for six seconds, and says what comes next tonight. press again for the time.': '点亮屏幕六秒，并显示今晚接下来是什么。再按一次显示时间。',
  'the venue said something: a notice, or help on the way to you': '场馆有消息：一条通知，或有人正来帮你', 'white three times': '白光三次', 'the venue said something: look at your phone': '场馆有消息：看看手机',
};

const OTHERS_ZH = {
  'showing {0#} of {1#} here': '这里 {1} 人，显示 {0} 人', 'SHOW OTHERS': '看看其他人',
};

const DUO_ZH = {
  'Two friends in this room': '场子里的两个朋友', 'Two friends near the bar': '吧台附近的两个朋友', 'Two friends by the stage': '舞台边的两个朋友', 'Two friends somewhere out the back': '后场的两个朋友',
  'Here with a friend?': '和朋友一起来的？', 'link your phones, and nobody has to go over alone.': '把两部手机连起来，就不用一个人去打招呼。',
  'your row says there are two of you. when one of you matches, you both meet them, under one number. they see both your names then, and you see theirs.': '别人会看到你们是两个人。其中一个配对成功，两个人就用同一个号码一起见面。那时对方会看到你们俩的名字，你们也会看到对方的名字。',
  'show them your letters': '给朋友看你的字母', 'GET LETTERS': '获取字母', 'good until {0#}': '{0} 前有效', 'or type the letters on their phone': '或输入朋友手机上的字母', 'LINK': '连接', 'those letters did not work. ask for new ones.': '这组字母无效，请朋友换一组。',
  'Does their phone show this number?': '朋友的手机显示这个数字吗？', 'only say yes if you can see it on your friend’s phone.': '亲眼看到朋友手机上是这个数字再选“是”。', 'Show them this number.': '给朋友看这个数字。', 'they say yes on their phone, and you are linked.': '朋友在自己手机上确认后就连好了。',
  'YES, THAT’S THEM': '是，就是我朋友', 'STOP': '停止', 'You’re here with {0}.': '你和 {0} 一起来的。', 'your friend': '你的朋友', 'they are not in this room right now, so you show as one person.': '朋友现在不在这里，所以别人看到你是一个人。', 'NOT TOGETHER ANY MORE': '不再一起行动',
  'linked with {0}. you show as two now.': '已和 {0} 连接，别人现在看到你们是两个人。', 'Here with {0}': '和 {0} 一起',
};

const START_ZH = {
  'How do you want to start?': '想怎么开始？', 'nothing here is for good. you can change it with one tap.': '都不是永久的，点一下就能改。', 'Just look around': '先随便看看', 'no card, no light. nobody is shown you until you pick one.': '不开卡片，不亮灯。选卡片之前没人看得到你。',
  'Let my song speak': '让歌替我说话', 'say what should open the show. people like the song, not a face.': '说说哪首歌该开场。大家喜欢的是歌，不是脸。', 'Say hi for 15 minutes': '打 15 分钟招呼', 'then your card puts itself away.': '之后卡片自动收起。',
  'I’m here with a friend': '我和朋友一起来的', 'link your phones and meet people as two.': '连起手机，两个人一起认识别人。', '{0#} people are saying hi now': '现在有 {0} 人在打招呼', 'not now': '先不用', 'Where to start': '从哪开始', 'the ways in, the quiet ones first.': '几种开始的方式，从最安静的说起。',
};

const CALM_ZH = {
  'Calm wristband': '手环不闪烁', 'it never blinks or flashes, and does not pulse to the beat. a call is one steady colour.': '手环不闪、不跟节拍跳动。提醒时只亮一种稳定的颜色。',
};

const KINDS_ZH = {
  'I don’t feel safe': '我觉得不安全', 'Unwanted touching': '不受欢迎的身体接触', 'A fight or a threat': '打架或威胁', 'Someone is unwell': '有人不舒服', 'What they wrote or posted': '对方写的或发的内容', 'Something dangerous here': '这里有危险', 'Lost or found something': '丢了或捡到东西', 'What is it about?': '是关于什么的？',
  'You are on the way.': '你正在过去。', 'Somebody on another device': '另一台设备上的同事', 'is on the way, since {0#}.': '正在过去，{0} 出发。', 'was on the way to them.': '当时正在过去。',
  'That is more than 5 minutes ago and it is not handled yet. Make sure that somebody got there.': '已经过了 5 分钟以上，还没有处理完。请确认真的有人到了。',
  'Take back that somebody is on the way?': '要撤回“有人过去”吗？', 'Only if you are sure: they are told that nobody is on the way now.': '确定没有人去再点：对方会收到“现在没有人过去”。',
  'Somebody else is still on the way, so they are told nothing.': '还有别的同事正在过去，所以不会通知对方。', 'They are told that nobody is on the way now.': '对方会收到“现在没有人过去”。',
  'YES, NOBODY IS GOING': '对，没有人去', 'YES, I’M NOT GOING': '对，我不去了', 'I’M GOING TOO': '我也过去', 'NOBODY IS GOING': '其实没有人去', 'TELL THE TEAM': '告诉同事是谁',
  'Take it over?': '要接过来吗？', 'Speak with them first, so that one of you goes.': '先跟对方说一声，确定由谁去。', 'TAKE IT OVER': '由我接手', 'NOBODY HAS THIS': '没有人在处理',
  'has this.': '在处理。', 'LET IT GO': '放手', 'I’VE GOT THIS': '我来处理', 'your name on the team': '你在团队里的名字', 'Your name on the team': '你在团队里的名字', 'TAKE IT': '接手',
};

const CHECKIN_ZH = {
  'All good with {0}?': '和 {0} 一切还好吗？', 'only you see this. your answer goes nowhere.': '只有你看得到，回答不会发给任何人。', 'All good': '一切都好', 'have fun. this will not ask again about them.': '玩得开心。不会再问你们的事。',
  'Finish kindly': '好好道别', 'they get a thank-you, and you both go on with the night.': '对方会收到一句感谢，你们各自继续今晚。', 'Check in on me': '关心我一下', 'fifteen minutes after you find someone, your phone asks if all is well, with a way out.': '找到对方十五分钟后，手机会问你是否还好，并给你一个离开的办法。',
  'Time to meet {0}: {1}.': '该去见 {0} 了：{1}。',
};

const POSTER_MORE = {
  'FROM THE VENUE': '场馆通知', 'nobody yet. be the first.': '还没有人，来当第一个。', '1 person playing tonight': '今晚有 1 人在玩', '{0#} people playing tonight': '今晚有 {0} 人在玩', 'ENDS': '结束', 'YOUR SONG TOO': '和你选的一样',
  'Poster for a screen here:': '这里屏幕用的海报：', 'both in turn': '两种语言轮流',
};

const NIGHT_ZH = {
  'Save tonight as a picture': '把今晚存成图片', 'your night in numbers. nobody you met is on it.': '只有你自己的数字，没有你认识的任何人。', 'saved to your phone.': '已存到手机。', "couldn't make the picture. try again.": '图片没做成，再试一次。',
  'match': '次配对', 'matches': '次配对', 'person found': '位找到的朋友', 'people found': '位找到的朋友', 'my opener, and I called it': '我选的开场曲，而且猜中了', 'my pick for the opener': '我选的开场曲',
};

const INFO_ZH = {
  'Free water': '免费饮用水', 'Toilets': '洗手间', 'Step-free ways and accessible toilets': '无障碍通道和洗手间', 'A quieter spot': '安静一点的地方', 'First aid': '急救', 'Getting home': '怎么回家',
  'Good to know here': '这里的实用信息', 'Good to know here ›': '这里的实用信息 ›', 'from the venue’s own team.': '由场馆团队填写。', 'Ask someone to walk you to the door': '请人送你到门口', 'the venue team comes to where you are.': '场馆团队会到你身边。', 'Walk me to the door': '送我到门口',
  'Good to know': '实用信息', 'What people ask you all night. It waits on every phone for whoever looks; nobody is called to it.': '客人整晚都在问的事。写在这里，谁想看就能在手机上看，不会打扰任何人。',
};

const BAND_HELP_ZH = {
  'GET HELP: UNPAIR next. GET HELP?: calls it off': 'GET HELP：下一项是 UNPAIR。GET HELP?：取消',
  'GET HELP: asks GET HELP? at once. GET HELP?: asks the venue team to come to you: SENDING, then ASKED': 'GET HELP：立刻问 GET HELP?。GET HELP?：请场馆团队到你身边：先 SENDING，再 ASKED',
};

const WANTED_ZH = {
  'MOST WANTED HERE': '这里最想听的', '{0#} people': '{0} 人', 'ME TOO': '我也选', 'YOURS': '你选的',
};

const PACKED_ZH = {
  'It’s packed in here.': '这里满员了。', 'the app holds only so many people at once, and this room is full. keep this open: it lets you in as soon as somebody leaves.': '应用同时能容纳的人数有限，这个房间已经满了。保持打开，有人离开就会自动让你进去。',
  'SEE MY NIGHT': '看看我的今晚', 'pick another venue': '换一个场馆',
};

const HUSH_ZH = {
  'Hush during the headline': '主秀时不打扰', 'while the headline act plays, your phone does not buzz and your wristband makes no sound. an answer from the venue team still gets through.': '主秀进行时，手机不震动，手环不出声。场馆团队的回复仍会提醒你。',
  'That was the show.': '今晚的演出结束了。', 'before you go:': '走之前：', 'Keep in touch': '保持联系', 'everyone you met tonight is on your night. a way to reach each other is shared only when you both keep it.': '今晚认识的人都在“我的今晚”里。双方都选择保留，才会互相看到联系方式。', 'Not going yet': '还不走',
};

const WAITING_ZH = {
  'nobody from the team has the app open right now, so do not wait for it. go to the bar, the door or anyone in a staff shirt.': '现在没有工作人员开着这个应用，不要等它。请去吧台、门口，或找任何一位工作人员。',
  'asked, but nobody from the team has the app open. go to the bar, the door or anyone in a staff shirt.': '已经发出，但现在没有工作人员开着这个应用。请去吧台、门口，或找任何一位工作人员。',
  'nobody has answered yet. they have been called again. if you can, go to the bar, the door or anyone in a staff shirt now.': '还没有人回应，已经再次呼叫。如果可以，请现在就去吧台、门口，或找任何一位工作人员。',
  'Nobody has answered yet.': '还没有人回应。', 'Team note:': '团队备注：', 'EDIT': '修改', 'ADD A NOTE': '加备注', 'only the team sees this': '只有团队看得到', 'A note for the team': '给团队的备注', 'CANCEL': '取消',
};

const DIM_ZH = {
  'Dimmer wristband': '手环调暗', 'half as bright, for a seated show or a longer night. still readable across a dark room.': '亮度减半，适合坐着看的演出，也更省电。暗处隔着房间仍看得清。', 'Lost and found': '失物招领',
};

const TELL_ZH = {
  'Tell me when my phone is asleep': '手机休眠时通知我', 'for tonight: a notification for a match, a wave or word from the venue, and never a name on it. you stay on the list for twenty minutes with your phone asleep. it goes through your browser’s own notification service.': '仅限今晚：配对、有人挥手或场馆有话说时发通知，通知里没有任何名字。手机休眠后，你会在列表里再留二十分钟。通知经由浏览器自带的推送服务发送。',
  'on an iPhone: Share, then Add to Home Screen, and open it from there.': 'iPhone 上：点“分享”，再“添加到主屏幕”，然后从主屏幕打开。', 'notifications are blocked for this page. allow them in your browser’s settings first.': '这个页面的通知被禁止了，请先在浏览器设置里允许。', 'this browser can’t show notifications.': '这个浏览器不支持通知。',
  'this browser’s notifications can’t be used just now. try again in a moment.': '现在用不了这个浏览器的通知，稍后再试。', 'phone going in your pocket?': '要把手机放进口袋？', 'TELL ME': '通知我',
};


const NARROW_ZH = {
  'Show only': '只看', 'everyone': '所有人', 'waved at you': '向你挥过手', 'your song too': '和你选的一样', 'your score too': '和你同分',
};

const NUDGE_ZH = {
  'Show reminders': '演出提醒', 'one when the break starts and you have no card on, and one five minutes before the headline.': '中场开始且你没亮卡片时提醒一次，主秀前五分钟提醒一次。', 'it’s the break. a good moment to meet someone.': '中场休息了，正好认识个人。', 'PICK A CARD': '选张卡片', 'five minutes to the headline.': '主秀还有五分钟开始。',
};

const QUIET_SET_ZH = {
  'quiet set: phones don’t buzz, and wristbands are dim and silent.': '安静演出：手机不震动，手环调暗并静音。', 'the venue asks for quiet. your phone won’t buzz until it’s over.': '场馆请大家安静。结束前你的手机不会震动。',
  'Quiet set': '安静演出', 'For a seated or acoustic set: phones stop buzzing, and wristbands go dim and silent. Help still gets through.': '适合坐着看或不插电的演出：手机停止震动，手环调暗并静音。求助仍会送达。', 'Quiet until {0}.': '安静到 {0}。', 'END IT NOW': '现在结束', '{0#} MIN': '{0} 分钟',
};

const CANT_ZH = {
  'Can’t make it': '去不了了', 'they are told right away, kindly. nobody is blocked.': '会马上友好地告诉对方，不会屏蔽任何人。', 'they know. no hard feelings.': '对方已经知道了，没关系。', '{0} can’t make it after all. it happens.': '{0} 来不了了，这很正常。',
};

const LIST_ZH = {
  'Cards as a list': '卡片用列表显示', 'every card on one screen, one under the other. nothing to swipe.': '所有卡片上下排在一个屏幕里，不用滑动。',
};

const STAFF_LIST_ZH = {
  'TO DO': '待处理', 'Which reports to show': '显示哪些举报', 'ALL': '全部', 'MINE': '我的', 'ALL ABOUT THEM': '只看这个人',
  'The room is full at {0#}. New phones wait at the door and are let in as people leave.': '房间已满（{0} 人）。新来的手机会在门口等，有人离开就放进来。',
};

const DUO_WORDS_ZH = {
  'Check on each other': '互相照应', 'only the two of you see these. they reach a wristband, and get through NOT NOW.': '只有你们俩看得到。会传到手环，NOT NOW 时也能收到。', 'You ok?': '你还好吗？', 'Come and find me': '来找我',
  '{0} asks if you’re ok.': '{0} 问你还好吗。', '{0} is all good.': '{0} 一切都好。', '{0} wants you to come and find them.': '{0} 想让你过去找 TA。', 'you said this at {0}': '你在 {0} 说的', 'give it a few seconds, then try again.': '等几秒再试。',
  'they are in this room.': '对方在这个场子里。', 'they are near the bar.': '对方在吧台附近。', 'they are by the stage.': '对方在舞台边。', 'they are somewhere out the back.': '对方在后场某处。',
};

const KEEPS_ZH = {
  'What this phone keeps': '这部手机存了什么', 'only here. the relay forgets the night at six in the morning.': '只存在这里。服务器早上六点就会忘掉今晚。', 'Contacts you both kept': '双方都保留的联系方式', 'none yet.': '还没有。', 'REMOVE': '删除', 'Remove {0}': '删除 {0}',
  'gone from this phone. they may still have yours.': '已从这部手机删除。对方可能还留着你的。', '1 earlier night': '1 个以前的夜晚', '{0#} earlier nights': '{0} 个以前的夜晚', 'DELETE EARLIER NIGHTS': '删除以前的夜晚', 'earlier nights deleted.': '以前的夜晚已删除。',
  'DELETE EVERYTHING': '全部删除', 'your name, your nights, your contacts and these settings. you leave the venue too, and your wristband lets go.': '你的名字、每晚的记录、联系方式和这些设置。你也会离开场馆，手环随之解除。', 'Delete everything on this phone?': '删除这部手机上的所有内容？', 'this can’t be undone.': '无法撤销。', 'Yes, delete it all': '是，全部删除',
};

const SPOTS_ZH = {
  'The venue closed that spot. You now meet {0}.': '场馆关闭了那个地点。你们现在在{0}见。', 'step-free': '无台阶', 'Meet at step-free spots': '只在无台阶的地点见面', 'only where there are no stairs. nobody is told you asked.': '只选没有楼梯的地点。不会告诉任何人你选了这个。',
  'this venue has not marked any step-free spots yet. ask the team to: new meetings use them from then on.': '这家场馆还没有标出无台阶的地点。可以请工作人员标一下，之后的见面就会选那里。',
  'Meeting spots': '见面地点', 'Close one that is roped off or too full: anyone on their way there is sent to another. Mark the step-free ones, the ones away from the speakers, and the ones your team can see from where it stands, for guests who ask for them. A line on how to find each one goes to the people meeting there.': '围起来或太挤的地点可以关闭：正要过去的人会改去别处。把无台阶的、离音箱远的和工作人员看得到的标出来，给需要的客人用。写一句怎么找到，会发给要去那里见面的人。', 'STEP-FREE': '无台阶',
};

const NOTICE_ZH = {
  'The same in Chinese': '同一句话的中文', 'The same in Chinese, if you can': '同一句话的中文（可不填）', 'Phones that read Chinese show this one. Left empty, they show the line above as it is.': '用中文的手机会显示这一句。不填的话，照原样显示上面那句。',
};

const TWO_ZH = {
  'your wristband has gone quiet. is it still on your wrist?': '手环没有信号了。它还在你手上吗？',
  'Just the two of us': '只要两个人', 'nobody is asked to join your meetings. a friend someone came with still comes along.': '不会让别人加入你们的见面。对方带来的朋友还是会一起来。',
  'Flash with every buzz': '震动时闪一下', 'the edge of the screen lights up once. for phones that can’t vibrate, or when you can’t feel it.': '屏幕边缘亮一次。适合不能震动的手机，或感觉不到震动的时候。',
};

const BACK_ZH = {
  'PLEASE HAND YOUR WRISTBAND IN': '请交还手环', 'Hand it in: {0}': '交还地点：{0!}', 'Any member of staff can take it.': '交给任何一位工作人员都可以。', 'I’M HANDING IT IN': '我这就还', 'the venue asks for its wristband back.': '场馆请你交还手环。',
  'Wristbands': '手环', 'On people now:': '现在戴着的：', 'Asked for them back at {0}.': '{0} 已请大家交还。', 'STOP ASKING': '不再提醒', 'Where to hand them in, if it matters': '在哪里交还（可不填）', 'Where to hand them in': '在哪里交还', 'ASK FOR THEM BACK': '请大家交还',
};

const REPLY_ZH = {
  'Where are you exactly?': '你具体在哪里？', 'Stay there, we can see you.': '在那儿别动，我们看到你了。', 'Can you get to the nearest bar?': '能走到最近的吧台吗？', 'Look for the staff shirt.': '找穿工作服的人。',
  'The team says:': '工作人员说：', 'The venue team wrote to you.': '场馆的工作人员给你发了消息。', 'You told them at {0}:': '你在 {0} 告诉对方：', 'Write to them': '写给对方', 'Write to the person who asked for help': '写给求助的人',
};

const GUIDE_WORDS_ZH = {
  'wakes it. you asked for help: the team knows, is on the way, or wrote to you. FIND STAFF: nobody on the team has the app open, so go to them': '点亮屏幕。你求助过：工作人员知道了、正在过来，或给你发了消息。FIND STAFF 是说现在没有工作人员开着这个应用，请直接去找他们', 'NOT NOW. they still come': 'NOT NOW。他们还是会来',
  'FACE held': '按住 FACE', 'SIDE held': '按住 SIDE',
  'wakes it. the friend you came with is asking, has answered, or has not answered you for five minutes: it is on your phone': '点亮屏幕。和你一起来的朋友在找你、回答了你，或五分钟没有回答你：在手机上看', 'wakes it. the venue told everyone something, or wants its wristband back': '点亮屏幕。场馆有通知，或请你交还手环',
  'wakes it. they called the meeting off: nobody is waiting for you': '点亮屏幕。对方取消了见面：没有人在等你', 'the venue, its team or your friend said something: look at your phone': '场馆、工作人员或你的朋友说了什么：看手机',
  'dim and still': '变暗且不闪', 'a quiet set: the venue asked, and your own settings come back after it': '安静演出：场馆要求的，结束后恢复你自己的设置',
};

const SEATED_ZH = {
  'it’s a seated show, so you meet at {0}. nobody has to leave their row before that.': '这是坐席演出，你们 {0} 再见面。在那之前谁都不用离开座位。', 'SEE YOU THEN': '到时见',
  'Seated show': '坐席演出', "When it is on, people who match are told to meet at the break or after the show, not in the middle of a song. It goes by tonight's times.": '打开后，配对的人会约在中场休息或散场后见面，不会在演唱中途。按今晚的时间表来。',
  'On for tonight.': '今晚已打开。', 'Off: people meet straight away.': '已关闭：大家马上见面。', 'TURN IT ON': '打开', 'TURN IT OFF': '关闭',
};

const TABS_ZH = {
  'Staff page': '工作人员页面', 'REPORTS': '举报', 'THE SHOW': '演出', 'THE ROOM': '场内',
};

const QUIETLY_ZH = {
  'Wave quietly': '悄悄挥手', 'they only find out if they wave at you too. then it’s a match.': '只有对方也向你挥手，才会知道。那时你们就配对了。', 'Waved quietly': '已悄悄挥手', 'LET THEM KNOW': '让对方知道',
};

const SEEN_ZH = {
  'What others see of you': '别人看到的你', 'right now, on a stranger’s phone. it changes as you do.': '此刻陌生人手机上的样子。你一变，它就跟着变。', 'Nobody sees you.': '没有人看得到你。', 'you are on NOT NOW. you are on no list, and your wristband is dark.': '你正处于 NOT NOW。你不在任何列表里，手环也是暗的。',
  'you have no card on and no song picked, so you are on no list.': '你没有打开卡片，也没有选歌，所以不在任何列表里。', 'your five seconds, as you recorded them.': '你录的那五秒。', 'your posed photo.': '你摆姿势的照片。', 'People you matched with': '和你配对的人', 'the name you typed, once you both said yes.': '双方都同意后，能看到你填的名字。',
  'how to spot you, until you have found each other:': '怎么认出你（找到彼此后就不再显示）：', 'your contact only if you both keep it.': '只有双方都选择保留，才能看到你的联系方式。', 'Never, to anyone': '永远不会告诉任何人', 'where exactly you are, who you turned down, or that you reported something.': '你的确切位置、你拒绝过谁、你举报过什么。', 'HIDE ME NOW': '马上隐藏我',
};

const AGAIN_ZH = {
  'the number has gone out. still looking for each other?': '数字已经熄灭了。你们还在找对方吗？', 'BRING THE NUMBER BACK': '让数字再亮起来', 'it lights up for both of you again, at the same spot.': '你们两边都会重新亮起，还是同一个地点。', 'the number is back for you both.': '你们两边的数字都重新亮了。', '{0} is still looking for you. the number is back.': '{0} 还在找你。数字又亮了。',
  'Say it on the screen': '用屏幕说', 'for when it is too loud, or you would rather show it. nothing is sent.': '太吵的时候，或者你更想给对方看。什么都不会发送。', 'Hi! It’s me :)': '嗨！是我 :)', 'I can’t hear you. Type it here?': '我听不见。可以在这里打字吗？', 'Shall we go somewhere quieter?': '我们去安静一点的地方吧？', 'One moment!': '等一下！', 'I need to go. Nice to meet you!': '我得走了，很高兴认识你！', 'your own words': '自己写', 'SHOW IT': '显示', 'tap to put it down': '点一下收起',
};

const WIPE_ZH = {
  'the venue team took down what you posted. keep it kind, and you can post again.': '场馆的工作人员撤下了你发的内容。保持友善，你可以再发。', 'Save data': '节省流量', 'clips on the floor load only when you tap one.': '舞池里的视频点一下才加载。',
  'TAKE DOWN THEIR POSTS': '撤下对方发的内容', 'Taken down at {0}.': '{0} 已撤下。', 'Take down what they posted?': '撤下对方发的内容？', 'Their song, clip and messages go. They stay in the room, are told the venue did it, and can post again.': '对方的歌、视频和消息会消失。对方留在场内，会知道是场馆做的，也可以再发。', 'TAKE IT DOWN': '撤下', 'LEAVE IT UP': '保留',
};

const POSTER_FEW_ZH = {
  'the first few are in. come and join them.': '已经有几个人在玩了，来加入他们吧。',
};

const INVITE_ZH = {
  'Bring someone in': '叫个人一起来', 'a code for the person next to you, or a link to send.': '给身边的人扫码，或发个链接。',
  'they point their camera at this. nothing to install.': '让对方用相机对准它，不用安装。', 'QR code into the app': '打开本应用的二维码', 'it opens on': '打开后是',
  'SEND THE LINK': '发送链接', 'Come and play On The Beat with me tonight:': '今晚来跟我一起玩 On The Beat：',
  'it doesn’t say who sent it, and it doesn’t link the two of you.': '它不会说是谁发的，也不会把你们俩连在一起。', 'copied. paste it to them.': '已复制，粘贴发给对方吧。',
  'your phone wouldn’t share it. show them the code.': '手机没能分享，让对方扫码吧。', 'BRING SOMEONE IN': '叫个人一起来',
  'TELL A FRIEND': '告诉朋友', 'sends a friend the time and place from your own phone. it doesn’t say who you are meeting.': '用你自己的手机把时间和地点发给朋友，不会说你要见谁。',
  'I’m at {0}, meeting someone new {1} now. I’ll message you after. If I don’t, call me.': '我在{0}，现在要去{1}见一位新朋友。见完给你发消息，没发的话就打给我。',
  'I’m at {0}, meeting someone new {1} at {2#}. I’ll message you after. If I don’t, call me.': '我在{0}，{2} 要去{1}见一位新朋友。见完给你发消息，没发的话就打给我。',
  'copied. paste it to a friend.': '已复制，粘贴发给朋友吧。', 'your phone wouldn’t share it. send them a message yourself.': '手机没能分享，自己给朋友发条消息吧。',
};

const INVITE_ZH2 = {
  'a show': '一场演出',
};

const BOARD_ZH = {
  'Team board': '团队留言板', 'For the rest of the team, and whoever is on next. Guests never see it, and it goes with the night.': '写给其他同事和下一班的人。客人看不到，今晚结束就清掉。',
  'Take off the board: {0}': '从留言板拿下：{0!}', 'Your name on the team': '你在团队里的称呼', 'Tell the team': '告诉团队', 'A line for the team board': '写在留言板上的话', 'PUT IT UP': '贴上去',
};

const NO_SIGNAL_ZH = {
  'NO SIGNAL': '没有信号', 'nobody new shows up until it is back. it reconnects by itself.': '信号恢复前不会出现新的人。它会自动重新连接。',
  'you were meeting {0}. as last heard:': '你正要去见{0!}。最后收到的信息：',
};

const WAYS_ZH = {
  'I’m shy at first': '我刚开始会有点害羞', 'I’d rather type than talk': '我更想打字聊', 'Face me when you talk, I read lips': '说话时请面对我，我会读唇', 'Give me a moment to answer': '请给我一点时间回答',
  'Loud spots are hard for me': '太吵的地方我受不了', 'No hugs, please': '请不要拥抱', 'I only have a few minutes': '我只有几分钟',
  'What helps you?': '怎样让你更自在？', 'up to three, for tonight.': '最多选三项，今晚有效。',
  'Good to know about {0}:': '关于{0!}，你可以知道：', 'what helps you, until you finish:': '怎样让你更自在，到你们聊完为止：',
};

const STAFF_THREE_ZH = {
  'TRY THE ALERT': '试一下提醒', 'Sent at {0#} to every staff page open here.': '{0} 已发到这里所有打开的工作人员页面。', 'Devices with notifications on: {0#}.': '已开通知的设备：{0} 台。',
  'Before doors: every staff device here should flash, sound and show a notification.': '开门前试一次：这里每台工作人员设备都应闪烁、响铃并弹出通知。',
  'Asks for help: {0#}, answered: {1#}.': '求助：{0} 次，已回应：{1} 次。', 'Usually in under a minute.': '通常一分钟内回应。', 'Usually in about {0#} min.': '通常约 {0} 分钟回应。',
  'Planned for {0#}, {1#} minutes.': '已排在 {0}，共 {1} 分钟。', 'DROP IT': '取消', 'Or start it later:': '或稍后开始：', 'When the quiet set starts': '安静时段几点开始', 'How long the quiet set lasts': '安静时段多长',
};

const OK_ZH = {
  'wakes it. the friend you came with is asking': '点亮屏幕。跟你一起来的朋友在问你', 'no: they are told to come and find you, and which area you are in': '不好：朋友会收到“来找我”，并知道你在哪个区域', 'yes: they are told all is good': '还好：朋友会收到“一切都好”',
};

const HEALTH_ZH = {
  'Running low:': '电量不足：', 'Not heard from for two minutes:': '两分钟没有信号：',
};

const LOUD_ZH = {
  'IMPORTANT FROM THE VENUE': '场馆重要通知', 'I’VE READ IT': '我看到了', 'Important:': '重要：',
  'fills every phone until it is read, and gets through a quiet set. For safety only, and never instead of an announcement: not everyone has the app.': '占满每部手机的屏幕直到看过为止，安静时段也会响。只用于安全，不能代替广播：不是每个人都装了这个应用。',
  'FILL EVERY PHONE': '占满每部手机', 'Please go to the nearest exit now': '请马上前往最近的出口', 'The show has stopped. Please stay where you are': '演出已停止，请留在原地',
  'Please move back from the stage': '请从舞台前往后退', 'Please leave by the way you came in': '请从进来的路离开',
};

const REPORTS_ZH = {
  'What you told the team': '你告诉过团队的事', 'only you and the venue team see this. they never get your name.': '只有你和场馆团队看得到。团队不会知道你的名字。', 'nothing yet tonight.': '今晚还没有。',
  'About somebody here': '关于这里的某个人', 'Something here': '这里的某件事', 'sent. the team has it.': '已发送，团队收到了。', 'somebody on the team has this one.': '团队里有人在处理。',
  'the team is on the way.': '团队正在过来。', 'the team has dealt with it.': '团队已处理。', 'you said you are ok.': '你说你没事了。', 'add something': '补充一点', 'ADD': '补充', 'added. the team sees it with your report.': '已补充，团队会和你的举报一起看到。',
  'WRITE BACK': '回复', 'to whoever reported it. you are not told who.': '发给举报的人。你不会知道是谁。', 'Write to whoever reported it': '写给举报的人',
};

const OMW_ZH = {
  '{0} is on the way.': '{0!}正在过来。', 'they know you are on your way.': '对方知道你在路上了。', '{0} said at {1#}: on my way.': '{0!}在 {1} 说：我这就过去。',
};

const TIMES_ZH = {
  'Tonight, by the clock': '今晚时间表', 'the show’s times, and yours.': '演出的时间，和你自己的。', 'the venue moved the times tonight.': '场馆今晚调整了时间。', 'you meet {0} {1}': '你要见{0!}，地点：{1}',
  'your card goes off by itself': '你的卡会自动关掉', 'see tonight’s times': '查看今晚的时间',
};

const ASK_ZH = {
  'A question': '一个问题', 'Yes, that’s fine.': '可以的。', 'Sorry, no.': '抱歉，不行。', 'We’ll find out and tell you.': '我们去问一下再告诉你。', 'Ask anyone in a staff shirt.': '问任何一位穿工作服的人。', 'We have it. Come and see us.': '在我们这里，过来拿吧。', 'Not handed in yet.': '还没有人交过来。',
  'Someone asks': '有人提问', 'You asked': '你问了', 'the team has closed this one.': '团队已处理完这一条。', 'Ask the venue team': '问问场馆团队', 'where something is, what is allowed, something lost. they answer here.': '东西在哪、什么可以做、丢了东西。他们会在这里回答。',
  'they see the question and roughly where you are, never your name. for anything urgent, have someone come to you instead.': '他们看得到问题和你大概在哪，看不到你的名字。紧急的事请直接叫人过来。', 'your question': '你的问题', 'ASK': '提问', 'asked. the answer comes to this phone.': '已提问，回答会发到这部手机。', 'Said earlier tonight': '今晚早些时候说过',
};

const MARKER_ZH = {
  'Marker at the bar:': '吧台的信标：', 'Marker by the stage:': '舞台边的信标：', 'Marker out the back:': '后面的信标：', 'heard clearly': '信号清楚', 'heard, but too faint to name the area. Is something in front of it?': '能收到，但太弱，认不出区域。前面是不是有东西挡着？',
  'not heard since {0#}. Is it plugged in?': '从 {0} 起没收到。还插着电吗？', 'Area markers': '区域信标',
};

const QUIETER_ZH = {
  'quieter': '较安静', 'QUIETER': '较安静', 'Meet somewhere quieter': '在安静一点的地方见面', 'a spot away from the speakers, where the venue has marked one. nobody is told you asked.': '离音箱远一点的地点，前提是场馆标出来了。没有人会知道你这样要求。',
  'this venue has not marked any quieter spots yet. new meetings use them once it does.': '这个场馆还没有标出较安静的地点。标出后，新的见面会用它们。',
};

const READY_ZH = {
  'Before doors': '开门之前', 'HIDE': '收起', 'SHOW': '展开', 'GO': '去看', 'done': '已完成', 'not yet': '还没有',
  'This device shows notifications when it is asleep.': '这台设备锁屏时也会显示通知。', 'The alert has been tried tonight.': '今晚试过提醒了。', 'The show’s five times are in.': '演出的五个时间都填好了。',
  'Good to know: water, toilets, first aid and the rest are written.': '实用信息写好了：饮水、洗手间、急救等。', 'At least one meeting spot is marked step-free.': '至少有一个见面地点标为无台阶。', 'Every area marker is heard clearly.': '每个区域信标信号都清楚。',
};

const WATCH_ZH = {
  'TELL ME WHEN SOMEONE IS': '有人时告诉我', 'WE’LL TELL YOU. TAP TO STOP': '会告诉你。点一下取消', 'someone is on {0} now.': '现在有人在 {0} 了。',
};

const TONGUE_ZH = {
  'Languages you speak or sign': '你会说或会打的语言', 'up to four.': '最多四种。', '{0} speaks or signs:': '{0!}会的语言：', 'you both do': '你们都会', 'the languages you speak or sign, until you finish:': '你会的语言，直到你们结束：', 'they read': '对方看',
};

const LOUD2_ZH = {
  'It fills the screen of everyone who arrives too, and holds back the notices planned for later. Take it down when it is over.': '之后到场的人也会看到满屏通知，而且定好时间的通知会暂停。事情结束后请撤下它。',
};

const DEVICES_ZH = {
  'Devices signed in here tonight: {0#}.': '今晚在这里登录的设备：{0} 台。', 'Everyone else needs the passcode again, and gets no alerts until then.': '其他人需要重新输入口令，在那之前收不到提醒。', 'SIGN THEM OUT': '让他们退出', 'SIGN OUT THE OTHERS': '让其他设备退出',
};

const ALOUD_ZH = {
  'SAY IT ALOUD': '念出来', 'Keep this screen on while the page is open.': '页面打开时保持屏幕常亮。',
};

const SHEET_ZH = {
  'PRINT THIS SHEET': '打印这一页', 'This venue has no team on the app, so nobody would read a call for help. This sheet is only for venues that have one.': '这个场馆没有团队在用这个应用，求助不会有人看到。这一页只给有团队的场馆用。',
  'Here on your own? Not for long.': '一个人来的？很快就不是了。', 'Meet someone at tonight’s show, only if you both say yes.': '在今晚的演出认识一个人，前提是你们都愿意。', 'Scan the code. It opens in your browser: nothing to install, no account.': '扫码，在浏览器里打开：不用安装，不用注册。',
  'Pick a card, or just look around.': '选一张卡，或者先随便看看。', 'If you both say yes, you get a name and a place to meet.': '你们都同意后，会看到名字和见面地点。', 'Nobody sees where you are, or your name, until you both say yes. One tap hides you.': '你们都同意之前，没有人看得到你在哪里或你的名字。点一下就能隐身。',
  'Not okay? Someone can come to you.': '感觉不对劲？可以叫人过来。', 'Ask the venue team quietly, from your phone.': '用手机悄悄告诉场馆团队。', 'Scan the code and go through to the first page.': '扫码，一直点到首页。', 'Ask them to come. Say where you are, if you can.': '请他们过来。方便的话写上你在哪里。',
  'Stay where people can see you. Your phone says when they are on the way.': '待在别人看得到你的地方。他们出发时手机会告诉你。', 'The team never gets your name. In an emergency, call the emergency number or find any member of staff.': '团队不会知道你的名字。紧急情况请拨打急救报警电话，或找任何一位工作人员。',
  'Sheets to print, in English and Chinese:': '可以打印的纸张（中英文）：', 'for the doors': '贴在入口', 'for the toilets: getting help': '贴在洗手间：如何求助',
};

const DUO2_ZH = {
  'Wait for me': '等等我', 'I’m heading off': '我要走了', '{0} asks you to wait for them.': '{0!}请你等一下。', '{0} is heading off.': '{0!}要走了。',
};

const NOAREA_ZH = {
  'Hide which area I’m in': '不显示我在哪个区域', 'others see “in this room” for you, never “near the bar”. the team still sees it if you ask for help, and a friend you ask to come and find you.': '别人只会看到你“在这个场子里”，不会看到“在吧台附近”。你求助时团队仍然看得到，你叫朋友来找你时朋友也看得到。',
};

const SLOW_ZH = {
  'More time on the wristband': '手环多等一会儿', 'its face stays lit for 12 seconds instead of 6, and a card you step to waits 6 before it is chosen instead of 3.': '屏幕亮 12 秒而不是 6 秒；切换到一张卡后等 6 秒才选定，而不是 3 秒。',
};

const QUIZ_ZH = {
  'Quiz for LET’S GUESS': 'LET’S GUESS 的题目', 'This show came with no questions, so the card is off. Write {0#} or more and it opens. Each person is asked {1#} of them, in their own order.': '这场演出没有自带题目，所以这张卡关着。写 {0} 道以上就会打开。每个人会被问其中 {1} 道，顺序各不相同。',
  'A question you are sure of': '一道你确定答案的题', 'The question': '题目', 'Option {0#} is the right one': '选项 {0} 是正确答案', 'Option {0#}': '选项 {0}', 'One line shown after the answer (optional)': '答题后显示的一句话（可不填）', 'A line shown after the answer': '答题后显示的一句话',
  'ADD THE QUESTION': '加上这道题', '{0#} more to go.': '还差 {0} 道。', 'PUT THIS ON THE PHONES': '发到手机上', 'TAKE THE QUIZ OFF': '撤下题目', 'Everyone who has begun loses their answers.': '已经开始答题的人会失去答案。', 'UNDO MY CHANGES': '撤销我的修改', 'On the phones now.': '已经在手机上了。',
};

const BUZZ_ZH = {
  'What each buzz means': '每种振动的意思', 'tap one to feel it.': '点一下感受。', 'something changed': '有变化', 'someone waved': '有人挥手', 'you both said yes': '你们都同意了', 'you found each other': '你们找到彼此了', 'time to meet': '该见面了', 'the venue team': '场馆团队', 'important, from the venue': '场馆重要通知',
};

const MENU_ZH = {
  'Menu': '菜单', 'THE VENUE': '场馆', 'YOU': '你', 'language, text size, contrast, movement and your wristband.': '语言、字号、对比度、动效和你的手环。', 'four promises, and what makes a match.': '四个承诺，以及怎样算匹配。', 'something dangerous, a fight, or somebody unwell.': '危险情况、打架，或有人不舒服。',
};

const REHEARSE_ZH = {
  'Try it first, with nobody': '先自己试一遍', 'one minute, on this phone only. see what a wave leads to.': '一分钟，只在这部手机上。看看挥手之后会怎样。', 'Try it first': '先试一遍', 'You wave at somebody made up, and see what happens.': '你向一个虚拟的人挥手，看看会发生什么。', 'Nobody is told, and nobody sees you.': '不会通知任何人，也没有人看得到你。',
  'START': '开始', 'PRACTICE: THIS PERSON IS NOT REAL': '练习：这个人不是真的', 'Your practice partner': '你的练习搭档', 'Look for the number': '找这个数字', 'You both go to the spot. Their phone or wristband shows the same number as yours.': '你们都去那个地点。对方的手机或手环会显示和你一样的数字。', 'When you are face to face, you both say so.': '见到面后，两个人都确认一下。',
  'That is all of it.': '就是这样。', 'For real, you can also move the time or the place, say you can’t make it, or finish with one tap.': '真正用的时候，你还可以改时间或地点、说来不了，或者点一下结束。', 'You can block anyone, and they are not told.': '你可以屏蔽任何人，对方不会知道。', 'And that is a no.': '这就是拒绝。', 'You never see each other again tonight, and they are not told why.': '今晚你们不会再看到对方，对方也不会知道原因。', 'You owe nobody a reason.': '你不需要向任何人解释。', 'SAY HI FOR REAL, 15 MINUTES': '真的打招呼，15 分钟',
};

const RECENT_ZH = {
  'What you missed': '你可能错过的', 'messages that came up on this phone tonight.': '今晚在这部手机上出现过的消息。', 'the last ones that came up here. only on this phone, and gone when you close the app.': '最近出现过的消息。只在这部手机上，关闭应用后就没了。', 'nothing yet.': '还没有。', 'Messages stay longer': '消息多停留一会儿', 'the short messages at the bottom of the screen wait three times as long.': '屏幕底部的短消息停留时间变为三倍。',
};

const LOG_ZH = {
  'What the team did tonight': '团队今晚做过的事', 'Every change made from this page, on any device. Reports keep their own times. It goes with the night.': '在任何设备上从这个页面做的每次更改。举报有自己的时间记录。今晚结束就清除。', 'SHOW FEWER': '收起', 'SHOW ALL': '全部显示', 'Nothing yet.': '还没有。',
  'Notice sent:': '已发通知：', 'Important notice sent:': '已发重要通知：', 'Notice taken down.': '通知已撤下。', 'The show’s times changed.': '改了演出时间。', 'The show’s times put back as listed.': '演出时间恢复为原定。', 'First song named:': '已公布第一首歌：', 'First song taken back.': '已撤回第一首歌。', 'Cards closed:': '已关闭的卡：', 'All cards opened.': '所有卡都已打开。', 'Meeting spots changed.': '改了见面地点。', 'Quiz put on the phones.': '题目已发到手机。', 'Quiz taken off.': '题目已撤下。', 'Quiet set started.': '安静时段开始。', 'Quiet set ended.': '安静时段结束。', 'Quiet set planned.': '已安排安静时段。', 'Tonight set to seated.': '今晚设为坐席。', 'Tonight set to standing.': '今晚设为站席。', 'Wristbands asked back.': '已请大家归还手环。', 'The ask for wristbands taken down.': '已撤下归还手环的请求。', 'Good to know changed:': '改了实用信息：', 'A reported person’s posts taken down.': '撤下了一位被举报者发布的内容。', 'Somebody taken off the app for tonight.': '有人今晚被移出应用。', 'Somebody let back on the app.': '有人已恢复使用应用。', 'The other devices signed out.': '其他设备已退出登录。',
};

const HOLD_ZH = {
  'Show a guest': '给客人看', 'Words on the whole screen, for a guest who can’t hear you or reads another language. Nothing is sent.': '把字放满整个屏幕，给听不见你说话或看另一种文字的客人。不会发送任何内容。', 'They read': '对方看', 'Your words, or theirs': '你的话，或对方的话',
  'I’m with the venue team. Are you okay?': '我是场馆团队的。你还好吗？', 'What do you need? Type it here.': '你需要什么？在这里打字。', 'First aid is on the way. I’ll stay with you.': '急救人员正在赶来。我会陪着你。', 'Come with me. It is quieter over there.': '跟我来，那边安静一些。', 'Would you like someone to walk you out?': '需要有人陪你出去吗？', 'Please move back a little. Thank you.': '请往后退一点，谢谢。',
};

const FIND_ZH = {
  'How to find it': '怎么找到', 'How to find it: {0}': '怎么找到：{0}', 'How to find it:': '怎么找到：',
};

const BETWEEN_ZH = {
  'Meet between the sets': '在两场之间见面', 'someone you match with during a set meets you at the break or after the show, so nobody misses a song. you can both still pick another time.': '演出中匹配到的人，会在中场休息或散场后和你见面，谁都不会错过歌。你们仍然可以另选时间。', 'tonight’s times are not in, so meetings start straight away.': '今晚的时间还没填，所以匹配后会马上见面。', 'you meet between the sets, at {0#}, so nobody misses a song.': '你们在两场之间见面，时间是 {0}，谁都不会错过歌。',
};

const URGENT_ZH = {
  'Sound and notify this device for urgent reports only. If every device here says so, they are all still notified of every report.': '这台设备只为紧急举报响铃和通知。如果这里所有设备都这样选，它们仍会收到每条举报的通知。',
};

const POINT_ZH = {
  'If we lose each other': '如果走散了', 'pick a spot now, while you can still talk. it shows on both phones, and stays here with no signal.': '趁现在还能说话，先选一个地点。两部手机上都会显示，没有信号时也还在这里。',
};

const UNSENT_ZH = {
  'Asking the venue team…': '正在联系场馆团队…', 'Not sent: the team does not know yet': '没有发出：团队还不知道', 'this phone cannot reach them. go to the bar, the door or anyone in a staff shirt now. it is sent as soon as it can be, while the app is open.': '这部手机联系不上他们。现在就去吧台、门口，或找任何穿工作服的人。只要应用开着，一有信号就会发出。', 'you asked for help a while ago and it was never sent. do you still need someone?': '你之前求助过，但一直没有发出。现在还需要人吗？', 'okay. the team was not asked.': '好的。没有通知团队。', 'not sent yet. it goes to the team when the signal is back, if you keep the app open.': '还没发出。保持应用打开，信号恢复后会发给团队。',
};

const BLOCKLATER_ZH = {
  'blocked on this phone. the room hears of it when the signal is back, if you keep the app open.': '已在这部手机上屏蔽。保持应用打开，信号恢复后全场生效。',
};

const LATER_ZH = {
  'no signal. it goes out when the signal is back, if you keep the app open.': '没有信号。保持应用打开，信号恢复后就会发出。',
};

const REFUSED_ZH = {
  'too many asks from here just now. go to the bar, the door or anyone in a staff shirt.': '刚才从这里发出的求助太多了。请去吧台、门口，或找任何穿工作服的人。',
};

const LOST_ZH = {
  'The app started again without tonight’s memory. Enter the passcode again now: until then nobody’s ask for help reaches this page.': '应用重新启动了，今晚之前的记录没有了。请马上重新输入口令：在那之前，这个页面收不到任何人的求助。',
  'The app started again at {0#} without tonight’s memory.': '应用在 {0} 重新启动，之前的记录没有了。',
  'Reports from before that are not listed. Phones that are open send their asks for help again by themselves. Walk the room once for anyone whose phone is off.': '在那之前的举报不会列在这里。开着应用的手机会自动再求助一次。请在场内走一圈，看看有没有手机没电的人需要帮助。',
  'Tonight has not been saved since {0#}.': '从 {0} 起，今晚的记录没有存下来。',
  'Everything works. If the app starts again before this line goes, the reports here are lost: write down what is still open.': '应用一切正常。但如果在这行字消失之前应用重新启动，这里的举报会丢失：请先把还没处理的记下来。',
  'The line dropped before an answer came. Send the passcode again.': '还没收到答复，连接就断了。请再提交一次口令。', 'Not connected. This page goes on trying by itself.': '没有连接。页面会自动一直重试。',
  'Not connected since {0#}.': '从 {0} 起没有连接。', 'New reports are not shown here, and nothing you tap is sent. Check this device’s signal, and use another one meanwhile.': '这里收不到新举报，你点的任何操作都不会发出。请检查这台设备的信号，先用另一台。',
};

const BACKONLY_ZH = {
  'What you write now reaches them only if their phone comes back.': '你现在写的话，只有对方手机恢复连接后才能看到。',
};

const QUOTE_ZH = {
  'Show the team what they wrote to me': '把对方写给我的话给团队看', 'with what they wrote to you.': '附上了对方写给你的话。', 'What they wrote to the person who reported them, who chose to show it:': '对方写给举报人的话，举报人选择给你们看：',
};

const AWAY_ZH = {
  '{0}’s phone is out of reach just now. they may still be on their way, or not. nobody says you have to wait.': '{0}的手机现在联系不上。对方可能还在路上，也可能不来了。你不必一直等。', 'whoever you are meeting is told, kindly, that you can’t make it.': '会礼貌地告诉你要见的人：你来不了了。',
};

const SHEET2_ZH = {
  'Borrow a wristband.': '借一只手环。', 'It lights up for you, so your phone can stay in your pocket.': '它会替你发光，手机可以留在口袋里。', 'Scan the code to open the app.': '扫码打开应用。', 'Take a wristband that shows four letters. Tap “pair” at the top of the app and type them in.': '拿一只显示四个字母的手环。点应用顶部的“配对”，输入字母。', 'Both show a number. If it is the same one, say YES.': '两边都会显示一个数字。一样就点“是”。', 'Bring it back here before you go. Unpair it, and it forgets you.': '走之前请还到这里。解除配对后，它就不再记得你。', 'Nothing to install. No account.': '无需安装，无需注册。', 'where wristbands are lent': '借手环的地方', 'ten cards to hand out': '十张派发小卡',
};

const CARDPLAN_ZH = {
  'Or for later tonight: tap the cards to be closed from a time on. None tapped opens them all.': '也可以提前安排：点选从某个时间起要关闭的卡。一张都不选就是全部打开。', 'From when': '从几点起', 'All open': '全部打开',
};

const EASY_ZH = {
  'Easier to read': '更易读', 'plain letters for the titles, and more room between letters, words and lines.': '标题用普通字体，字、词、行之间留更多空隙。',
};

const OFF_ZH = {
  '{0} headed off. enjoy the show.': '{0} 先走了。好好看演出。',
};

const BLOCKED_ZH = {
  'instant and silent, for the whole night. a slip can be undone in the menu.': '立即生效，对方不知道，今晚都有效。点错了可以在菜单里撤销。', 'Someone you met': '你见过的人', 'People you blocked': '你屏蔽的人', 'only on this phone. they are never told, either way.': '只存在这部手机上。屏蔽或撤销，对方都不会知道。', 'Let {0} see you again': '让{0}重新看到你', 'undone. you can see each other again.': '已撤销。你们又能看到对方了。',
};

const DRILL_ZH = {
  'Practise': '练习', 'NEXT': '下一步', 'PRACTICE, NOT REAL': '练习，不是真的', 'New to this page? Answer three made-up asks, one step at a time. Nothing is sent.': '第一次用这个页面？跟着步骤回应三个假想的求助。什么都不会发出去。',
  'now near the bar': '现在在吧台附近', 'now near the stage': '现在在舞台附近', 'I feel dizzy.': '我头晕。', 'Will not leave me alone.': '一直缠着我不放。', 'Stay by the bar, I have a blue shirt.': '请待在吧台旁，我穿蓝色上衣。', 'Spoke to them at the stage, 21:40.': '21:40 在舞台边和对方谈过。',
  'It comes up in red above everything, on every staff device here, with a sound. First take it, so nobody else sets off too.': '它会以红色出现在最上面，这里每台工作设备都会响。先接手，免得其他人也赶过去。', 'The team sees who has it.': '团队能看到是谁接手的。',
  'Tell them you are coming before you walk.': '出发前先告诉对方你来了。', 'Their phone says: Someone is on the way.': '对方手机会显示：有人正在过来。',
  'You can write to them while you look for them. Their screen says they asked, so you know who it is.': '找人时可以给对方写话。对方屏幕上写着已求助，你就知道是谁。', 'It is on their phone now. Nobody else sees it.': '已经在对方手机上了，别人看不到。',
  'Only when they are okay, and not before.': '确认对方没事了才点，不要提前。', 'Their phone says it is dealt with, and that they can ask again.': '对方手机会说已处理，需要的话可以再求助。',
  'About someone · P-12 · reported once by 1 person': '关于某人 · P-12 · 1 人举报 1 次', 'Nobody here has a name, only a number for tonight, and you are not told who reported them. Take it, and go and look first.': '这里没有名字，只有今晚的编号，也不会告诉你是谁举报的。先接手，再过去看看。',
  'Add a note of what you saw, for whoever is on next.': '把你看到的记一笔，留给接班的人。', 'Only the team sees notes. They go at six in the morning.': '备注只有团队能看到，早上六点清除。',
  'If it goes on, take them off the app for tonight. They can be let back on.': '如果对方还不停，就让对方今晚不能再用。之后可以恢复。', 'They are hidden, their meetings end, and their phone says the venue team did it.': '对方会被隐藏，见面结束，手机会说明是场馆团队做的。',
  'Then close it.': '然后结案。', 'Whoever reported it sees that the team has dealt with it.': '举报的人会看到团队已经处理。',
};

const LATE_ZH = {
  'the spot you two picked is closed now. pick another one.': '你们约好的地点现在关闭了。请另选一个。', 'Planned notice not sent, its time had passed:': '安排好的通知没有发出，时间已经过了：',
};

const NOBODY_ZH = {
  'we could not tell who that report was about. use Report something else in the menu, or tell a member of staff.': '没能认出你举报的是谁。请用菜单里的“举报其他事情”，或直接告诉工作人员。',
};

const NEWER_ZH = {
  'there is a newer version of the app. nothing you did tonight is lost.': '应用有新版本了。你今晚的内容都还在。', 'LOAD IT': '加载新版', 'There is a newer version of this page. You stay signed in.': '这个页面有新版本了。你不需要重新登录。',
};

const SPEAK_ZH = {
  'Read messages aloud': '读出消息', 'news on this phone is spoken as it comes: a match, where to go, a word from the venue. never while your phone is asleep. wear earphones, or people near you hear it too.': '有新消息就读出来：配对成功、去哪里见面、场馆的话。手机休眠时不会读。请戴耳机，不然旁边的人也会听到。', 'messages are read aloud from now on.': '从现在起会读出消息。', 'you both said yes. meet {0} {1}. your number is {2#}.': '你们都同意了。去{1}见 {0}。你们的号码是 {2}。', 'you both said yes. you meet {0} at {1#}.': '你们都同意了。{1} 和 {0} 见面。',
};

const COMING_ZH = {
  'COMING, HERE: FINISH next. COMING?, HERE?: calls it off': 'COMING、HERE：下一项是 FINISH。COMING?、HERE?：取消', 'COMING: asks COMING? at once. COMING?: tells whoever you are meeting that you are on your way: SENDING, then TOLD. after that it is HERE, for when you are at the spot': 'COMING：立刻问 COMING?。COMING?：告诉你要见的人你在路上了：先 SENDING，再 TOLD。之后这里变成 HERE，到了见面点再用',
};

const REPEAT_ZH = {
  'more than one person': '不止一人举报',
};

const INSTALL_ZH = {
  'Put it on your home screen': '放到主屏幕', 'opens like an app, and notifications work with it closed.': '像应用一样打开，关着也能收到通知。', 'on an iPhone: tap Share, then Add to Home Screen, and open it from there.': '在 iPhone 上：点“分享”，再点“添加到主屏幕”，然后从主屏幕打开。', 'it starts fresh there, as a new person tonight: best done before you pick a card or pair a wristband. here, stop your card or leave first.': '从主屏幕打开时是全新的开始，今晚会算作另一个人。最好在选卡或配对手环之前做；否则请先在这里停下卡片或离开。', 'it is on your home screen.': '已放到主屏幕。',
};

const OUT_ZH = {
  '1 open report is not in this list.': '有 1 条未处理的举报不在这个列表里。', '{0#} open reports are not in this list.': '有 {0} 条未处理的举报不在这个列表里。', 'It cannot wait.': '这条很紧急。', 'One of them cannot wait.': '其中有紧急的。',
};

const WAITS_ZH = {
  'How long the wait is': '要等多久', 'said at {0#}': '{0} 更新', 'Bar': '吧台', 'Merch': '周边摊', 'Cloakroom': '衣帽间', 'no wait': '不用等', 'a short wait': '等一小会儿', 'a long wait': '要等很久', 'Seen under Good to know and on the poster. It goes after 30 minutes unless you say it again.': '显示在“实用信息”和海报上。30 分钟后自动消失，除非你再说一次。', 'Waiting time said:': '更新了等候时间：', 'CLEAR': '清除',
};

const UNSURE_ZH = {
  'What you did at {0#} may not have been sent.': '你在 {0} 做的操作可能没有发出去。', 'Look below before you do it again.': '重做之前，请先看看下面。',
};

const NOTMET_ZH = {
  '{0#} · did not get to meet {1}': '{0} · 没能和 {1} 见上面',
};

const NOTMETAT_ZH = {
  'matched at {0#}': '{0} 配对', 'matched at {0#}. you did not get to meet.': '{0} 配对。没能见上面。',
};

const QUIZEDIT_ZH = {
  'SAVE THE QUESTION': '保存这道题', 'LEAVE IT AS IT WAS': '保持原样',
};

const HANDED_ZH = {
  'Handed in tonight': '今晚捡到的物品', 'Yours? Ask the venue team, and say what only you would know about it.': '是你的吗？去问场馆工作人员，并说出只有你才知道的细节。', 'Handed in:': '捡到物品：', 'Something handed in was given back.': '有一件捡到的物品已归还。', 'Guests see it under Good to know. Say what it is and no more: ask whoever comes for it what else they know about it. No names.': '客人在“实用信息”里看得到。只写是什么：有人来领时，再问对方还知道哪些细节。不要写名字。', 'Given back: {0}': '已归还：{0}', 'GIVEN BACK': '已归还', 'A black jacket': '一件黑色外套', 'What was handed in': '捡到了什么', 'ADD IT': '加上', 'The list is full. Take one off first.': '列表满了，请先去掉一条。',
};

const STANDING_ZH = {
  'Where things stand': '现在的状态', 'Quiet set, until': '安静时段，到', 'Quiet set, from': '安静时段，开始于', 'On every phone:': '所有手机上显示：', 'Notices waiting, the next at': '还有定时通知，下一条在', 'These cards close at': '这些卡片关闭于', 'Every card opens at': '所有卡片开放于', 'Meeting spots closed:': '已关闭的见面点：', 'Tonight is set to seated.': '今晚设为坐席。', 'Wristbands asked back:': '请归还手环：',
};

const LOW_ZH = {
  'Keep it off my screen': '不要显示在我的屏幕上', 'for when someone near you should not know. this phone then says only “question sent”, and “question seen” once somebody is coming. it does not buzz or speak. the team is told to come over without saying you asked.': '适合不想让身边的人知道的时候。这部手机只会显示“问题已发出”，有人过来时显示“问题已看到”，不震动也不出声。工作人员会被告知：过来时不要说是你求助的。', 'Sending your question…': '正在发送你的问题…', 'Question not sent yet': '问题还没发出去', 'no way through from this phone. ask at the bar, the door or anyone in a staff shirt.': '这部手机现在发不出去。去吧台、门口，或找任何穿工作服的人问。', 'Question sent': '问题已发出', 'nobody has looked at it yet.': '还没有人看。', 'no answer yet. the bar, the door or anyone in a staff shirt can answer too.': '还没有回复。吧台、门口或任何穿工作服的人也能回答。', 'Question seen': '问题已看到', 'it is being looked at.': '正在处理。', 'READ THE ANSWER': '看回复', 'HIDE IT': '收起来', 'question sent.': '问题已发出。', 'okay.': '好的。', 'your question from a while ago was never sent. do you still want to ask it?': '你刚才的问题一直没发出去。还想问吗？', 'ASK IT': '再问', 'A question to the venue': '给场馆的问题',
  'They asked without it showing: somebody near them may be the reason. Walk over as if by chance, and do not say that they asked.': '对方是悄悄求助的：原因可能就在身边的人。请像碰巧路过一样走过去，不要说是对方求助的。', 'Since {0#} their screen says “question seen”.': '从 {0} 起，对方屏幕显示“问题已看到”。', 'Their screen says only “question sent”.': '对方屏幕只显示“问题已发出”。', 'What you write stays closed on their phone until they tap it.': '你写的内容在对方手机上是收起的，点开才看得到。',
};

const NOTAKEN_ZH = {
  'Nobody has taken this yet.': '还没有人接手。',
};

const PARTS_ZH = {
  'Reading': '文字和显示', 'Sound and movement': '声音和动画', 'When it calls you': '什么时候提醒你', 'Privacy': '隐私',
};

const PAUSED_ZH = {
  'The venue has paused the app': '场馆暂停了这个应用', 'follow what the staff here tell you. don’t go to a meeting spot now.': '请听现场工作人员的安排。现在不要去见面点。', 'your meeting waits. the other person sees this page too.': '你们的见面先等一等，对方看到的也是这个页面。', 'you are on nobody’s list. it goes on by itself when the team lets it.': '你现在不在任何人的列表里。工作人员恢复后会自动继续。', 'The friend you came with': '和你一起来的朋友', 'the app is on again.': '应用已恢复。',
  'wakes it. the venue told everyone something, wants its wristband back or paused the app, or it is the time you set to leave': '点亮它。场馆通知了大家、要收回手环或暂停了应用，或者到了你设定的离开时间', 'The app paused.': '应用已暂停。', 'The app let go on.': '应用已恢复。', 'The app is paused, since': '应用已暂停，自', 'Pause the app': '暂停应用', 'For an emergency, or a show that has stopped. Every phone says so and tells people not to go to a meeting spot. Nobody is on a list and no new meeting begins. Asking for help, reporting and blocking still work.': '用于紧急情况或演出中断。每部手机都会显示暂停，并提醒大家不要去见面点。没有人会出现在列表里，也不会开始新的见面。求助、举报和屏蔽仍然可用。', 'LET IT GO ON': '恢复', 'YES, PAUSE IT FOR EVERYONE': '确定，为所有人暂停', 'PAUSE IT': '暂停', 'Send an important notice too, so that people know what to do.': '也请发一条重要通知，让大家知道该怎么做。', 'The app is paused since {0#}.': '应用从 {0} 起暂停。', 'Every phone here says so.': '这里的每部手机都已显示。',
};

const PPAUSED_ZH = {
  'paused by the venue for now. follow the staff.': '场馆已暂停应用，请听工作人员安排。',
};

const DRILLLOW_ZH = {
  'He keeps following me.': '他一直跟着我。', 'The red line matters most here. Their phone hides that they asked, because whoever stands beside them could see it. Take it.': '这里最重要的是红字。对方的手机不显示求助过，因为身边的人可能会看到。先接手。', 'Say that you are coming. Their phone does not buzz.': '告诉对方你在过来。对方的手机不会震动。', 'Their phone says only: Question seen.': '对方的手机只显示：问题已看到。', 'Walk past as you would anyway, with nothing in your hand that shows this page. Talk about something ordinary, such as a ticket check, and get them a few steps away before you ask anything. Close it only when they are okay.': '像平时一样走过去，手里不要露出这个页面。先说些平常的事，例如查票，把对方带开几步再问。确认对方没事后才关闭。', 'The line about a question goes from their screen. Nothing else changes on it.': '对方屏幕上那行“问题”会消失，其他什么都不变。',
};

const LOUDREAD_ZH = {
  'Phones that have read it:': '已读手机：', 'phones here:': '现场手机：',
};

const CLIPLATER_ZH = {
  'sending. keep the app open.': '正在发送，先别关掉应用。', 'that did not get through: the signal is too weak here. try again somewhere else.': '没有发出去：这里信号太弱。换个地方再试一次。',
  'not sent yet: no signal. it goes when the signal is back, if you keep the app open.': '还没发出：没有信号。只要不关掉应用，信号恢复后就会发出。',
};

const KNOWN_ZH = {
  'the venue already says:': '场馆已经说明：',
};

const HELPLOW_ZH = {
  'Keep every ask for help off my screens': '求助一律不显示在我的屏幕上', 'when you ask the venue team to come, this phone says only “question sent”. from the wristband too: it shows ASKED for a moment, then nothing more. the team is told not to say you asked.': '你请场馆工作人员过来时，这部手机只显示“问题已发出”。用手环求助也一样：它只短暂显示 ASKED，之后不再显示。工作人员会被告知不要说是你求助的。',
};

const UNCLIP_ZH = {
  'TAKE MINE BACK': '收回我的', 'Take your dances and poses back?': '收回你的舞蹈和姿势吗？', 'they go from the floor, and from anyone you sent one straight to. whoever already saw it has seen it. people you matched with stay.': '它们会从舞池里消失，直接发给别人的也会收回。已经看过的人就是看过了。配对成功的人不受影响。', 'TAKE THEM BACK': '全部收回', 'gone. nobody can open them now.': '已收回，现在没有人能打开。', 'no signal. they go as soon as it is back, if you keep the app open.': '没有信号。只要不关掉应用，信号一恢复就会收回。', 'COUNT ME IN': '倒数开始', 'get ready…': '准备…', 'that did not record. try again.': '没有录下来，再试一次。',
};

const PICKED_ZH = {
  'TAKE IT DOWN': '撤下', 'your track is off the wall.': '你选的歌已从墙上撤下。', 'no signal. your track goes from the wall as soon as it is back.': '没有信号。信号一恢复，你选的歌就会从墙上撤下。', 'SHOW TONIGHT’S SET LIST': '显示今晚的歌单', 'it may give the show away.': '看了会提前知道今晚唱什么。', 'No spoilers': '不想提前知道歌单', 'tonight’s set list stays folded until you tap to see it. what other people pick is still on the wall.': '今晚的歌单会先收起，点一下才显示。别人选的歌仍会出现在墙上。',
};

const LOSTLIST_ZH = {
  'No signal, so the list of venues is not here yet.': '没有信号，场馆列表还没有加载出来。', 'it is asked for again every few seconds. this page can stay open.': '每隔几秒会自动重试，这个页面不用关。', 'Please follow the staff here': '请听现场工作人员的安排',
};

const ANSWERS_ZH = {
  'the answer': '正确答案', 'your answer': '你的答案', 'your answer, and right': '你的答案，答对了', 'LOOK BACK AT MY ANSWERS': '回看我的答案', 'Your answers': '你的答案', 'only you see these.': '只有你能看到。',
};

const REACH_ZH = {
  'COPY': '复制', 'COPIED': '已复制', 'HOLD IT TO COPY': '长按文字复制', 'you both kept it, but they left no way to reach them.': '你们都选了保留，但对方没有留下联系方式。',
};

const PASSED_ZH = {
  'Not for me': '不想看到', 'they go from your lists tonight. they aren’t told, and can still see you.': '今晚你的列表里不再出现对方。对方不会知道，也仍然能看到你。', 'gone from your lists tonight.': '今晚不会再出现在你的列表里。', 'back on your lists.': '已放回你的列表。', 'people you took off your own lists. they are never told.': '你从自己列表里移走的人。对方不会知道。', 'Put {0} back on my lists': '把{0}放回我的列表',
};

const STAFFED_ZH = {
  'staff can see it': '工作人员看得到', 'Meet where staff can see': '在工作人员看得到的地方见面', 'a spot the venue’s staff can see from where they stand, where it has marked one. nobody is told you asked.': '如果场馆标出了工作人员看得到的地点，就在那里见面。不会告诉别人是你要求的。', 'this venue has not marked any spots its staff can see yet. new meetings use them once it does.': '这个场馆还没有标出工作人员看得到的地点。标出后，新的见面会用上。', 'STAFF CAN SEE IT': '工作人员看得到',
};

const THERE_ZH = {
  'I’M AT THE SPOT': '我到了', 'they know you are at the spot.': '对方知道你已经到了。', '{0} has been at the spot since {1#}.': '{0!}从 {1} 起就在见面点等你。', '{0} is at the spot: {1}.': '{0!}已经到见面点：{1}。',
};

const GOBY_ZH = {
  'Tell me when it is time to go': '到时间提醒我离开', 'for a last train or a lift home. only you see it.': '赶末班车或有人来接时用。只有你能看到。', 'set for {0#}. only you see it.': '已设为 {0}。只有你能看到。', 'when do you want to leave?': '你想几点离开？', 'your phone says so, and your wristband too if you wear one. a phone that is asleep says it only with notifications on.': '到时手机会提醒你，戴着手环的话手环也会。手机锁屏时，需要打开通知才能提醒。', 'pick a time in the next twelve hours.': '请选十二小时以内的时间。', 'TELL ME THEN': '到时提醒我', 'don’t tell me': '不用提醒', 'okay. you hear from us at {0#}.': '好的，{0} 提醒你。', 'okay, no reminder.': '好的，不提醒了。', 'it’s time to go. you set this yourself.': '该走了。这是你自己设的提醒。', 'you set this as your time to go': '你设定的离开时间',
};

const SHEETLOW_ZH = {
  'Is somebody with you who should not know? Tick “Keep it off my screen” first.': '身边有人不该知道？先勾选“不显示在我的屏幕上”。',
};

const PRONOUN_ZH = {
  'My pronouns': '怎么称呼我', 'she / her': '她', 'he / him': '他', 'they / them': 'TA', 'she or they': '她或 TA', 'he or they': '他或 TA', 'any pronoun is fine': '怎么称呼都可以', 'just use my name': '叫我的名字就好',
};

const WAITED_ZH = {
  'you have waited {0#} minutes. that is long enough, if you want it to be.': '你已经等了 {0} 分钟。如果不想等了，可以不等。', 'they are told kindly, and nobody is asked why.': '会客气地告诉对方，不会问原因。', 'CALL IT OFF': '取消见面',
};

const CRASH_ZH = {
  'Something broke on this page.': '这个页面出了问题。', 'your night is kept. open it again, and you are back where you were.': '今晚的记录都还在。重新打开就能继续。', 'OPEN IT AGAIN': '重新打开', 'I need help: have someone come to me': '我需要帮助：请叫人过来', 'asking the venue team…': '正在联系场馆工作人员…', 'the venue team has it. stay where people can see you.': '场馆工作人员收到了。请待在有人看得到你的地方。', 'it did not get through. ask at the bar, the door or anyone in a staff shirt.': '没有发出去。请到吧台、门口，或找穿工作服的人帮忙。', 'This page stopped.': '页面停止了。', 'Reports are not shown until it is open again. If it does not come back by itself, open it again here, or use another device.': '重新打开之前看不到举报和求助。如果没有自动恢复，请在这里重新打开，或换一台设备。',
};

const HEARING_ZH = {
  'This device has stopped sounding. Tap anywhere to hear new reports again.': '这台设备已经不出声了。点一下任意位置，就能重新听到新举报。',
};

const FLOOR_ZH = {
  'Play your five seconds': '播放你的五秒', 'did not load. tap to try again': '没有加载出来，点一下重试',
};

const BANDLOW_ZH = {
  'your wristband is down to {0#}%. it may not last the night: ask for another where you got it, or keep your phone close.': '你的手环只剩 {0}% 电量，可能不够用到今晚结束。可以去领取处换一个，或者把手机放在身边。', 'wakes it. it may not last the night: ask for another where you got it': '点亮屏幕。电量可能不够用到今晚结束，可以去领取处换一个',
};

const WROTE_ZH = {
  'wakes it. they wrote where they are: read it on your phone': '点亮屏幕。对方写了自己在哪里：在手机上看',
};

const MOVEDW_ZH = {
  'wakes it. where or when you meet has changed, somebody asks to change it, or somebody asks to join: it is on your phone': '点亮屏幕。见面的时间或地点变了、有人想改，或有人想加入：在手机上看',
};

const HELPOFF_ZH = {
  'Nobody from the venue team is on the way now. Go to the bar, the door or anyone in a staff shirt if you can.': '现在没有工作人员在过来。可以的话，请到吧台、门口，或找穿工作服的人。', 'The venue team opened your ask again.': '场馆的工作人员重新处理你的求助了。',
};

const QUIETF_ZH = {
  '{0!} has not answered for five minutes.': '{0} 五分钟没有回答了。', 'their phone may be in a pocket or flat. go and look for them, or ask the venue team.': '对方的手机可能在口袋里，或者没电了。去找一下，或请场馆的工作人员帮忙。',
};

const CALLEDOFF_ZH = {
  'They say they are OK now': '对方说现在没事了', 'You were on the way to them. If something seems wrong, go and look all the same.': '你们正在过去的路上。如果觉得不对劲，还是去看一下。', 'They had asked without it showing: somebody near them may have made them say so.': '对方求助时选了不显示：可能是身边的人让他们这样说的。', 'Changed by them at {0#}.': '对方在 {0} 改过内容。', 'They said at {0#} that they are OK now.': '对方在 {0} 说现在没事了。',
};

const UNSAID_ZH = {
  'the signal is back, but what you said about where you are was too old to send. say it again if it still holds.': '信号恢复了，但你之前说的自己在哪里已经过时，没有发出。如果现在还是这样，请再说一次。',
};

const ABOUTME_ZH = {
  'About me': '关于我', 'only people you match with see this. leave out what you like.': '只有和你配对的人看得到。不想填的可以不填。', 'MORE ABOUT ME': '再填一些',
  'that is as many as fit. take one off first.': '已经选满了，先取消一项。', 'How I like to meet': '我喜欢怎样见面', 'for every new meeting from now on.': '从现在起，每次新的见面都按这里来。',
  'between sets, somewhere quieter, step-free, or just the two of us.': '演出间隙、安静的地方、无台阶，或只有我们两个人。',
};

export const ZH = { ...ABOUTME_ZH, ...UNSAID_ZH, ...CALLEDOFF_ZH, ...QUIETF_ZH, ...HELPOFF_ZH, ...MOVEDW_ZH, ...WROTE_ZH, ...BANDLOW_ZH, ...FLOOR_ZH, ...HEARING_ZH, ...CRASH_ZH, ...WAITED_ZH, ...PRONOUN_ZH, ...SHEETLOW_ZH, ...GOBY_ZH, ...THERE_ZH, ...STAFFED_ZH, ...PASSED_ZH, ...REACH_ZH, ...ANSWERS_ZH, ...LOSTLIST_ZH, ...PICKED_ZH, ...UNCLIP_ZH, ...HELPLOW_ZH, ...KNOWN_ZH, ...CLIPLATER_ZH, ...LOUDREAD_ZH, ...DRILLLOW_ZH, ...PPAUSED_ZH, ...PAUSED_ZH, ...PARTS_ZH, ...NOTAKEN_ZH, ...LOW_ZH, ...STANDING_ZH, ...HANDED_ZH, ...QUIZEDIT_ZH, ...NOTMETAT_ZH, ...NOTMET_ZH, ...UNSURE_ZH, ...WAITS_ZH, ...OUT_ZH, ...INSTALL_ZH, ...REPEAT_ZH, ...COMING_ZH, ...SPEAK_ZH, ...NEWER_ZH, ...NOBODY_ZH, ...LATE_ZH, ...DRILL_ZH, ...BLOCKED_ZH, ...OFF_ZH, ...EASY_ZH, ...CARDPLAN_ZH, ...SHEET2_ZH, ...AWAY_ZH, ...QUOTE_ZH, ...BACKONLY_ZH, ...LOST_ZH, ...REFUSED_ZH, ...LATER_ZH, ...BLOCKLATER_ZH, ...UNSENT_ZH, ...POINT_ZH, ...URGENT_ZH, ...BETWEEN_ZH, ...FIND_ZH, ...HOLD_ZH, ...LOG_ZH, ...RECENT_ZH, ...REHEARSE_ZH, ...MENU_ZH, ...BUZZ_ZH, ...QUIZ_ZH, ...SLOW_ZH, ...NOAREA_ZH, ...DUO2_ZH, ...SHEET_ZH, ...ALOUD_ZH, ...DEVICES_ZH, ...LOUD2_ZH, ...TONGUE_ZH, ...WATCH_ZH, ...READY_ZH, ...QUIETER_ZH, ...MARKER_ZH, ...ASK_ZH, ...TIMES_ZH, ...OMW_ZH, ...REPORTS_ZH, ...LOUD_ZH, ...HEALTH_ZH, ...OK_ZH, ...STAFF_THREE_ZH, ...WAYS_ZH, ...NO_SIGNAL_ZH, ...BOARD_ZH, ...INVITE_ZH2, ...INVITE_ZH, ...POSTER_FEW_ZH, ...WIPE_ZH, ...AGAIN_ZH, ...SEEN_ZH, ...QUIETLY_ZH, ...TABS_ZH, ...SEATED_ZH, ...GUIDE_WORDS_ZH, ...REPLY_ZH, ...BACK_ZH, ...TWO_ZH, ...NOTICE_ZH, ...SPOTS_ZH, ...KEEPS_ZH, ...DUO_WORDS_ZH, ...STAFF_LIST_ZH, ...LIST_ZH, ...CANT_ZH, ...QUIET_SET_ZH, ...NUDGE_ZH, ...NARROW_ZH, ...TELL_ZH, ...DIM_ZH, ...WAITING_ZH, ...HUSH_ZH, ...PACKED_ZH, ...WANTED_ZH, ...BAND_HELP_ZH, ...INFO_ZH, ...NIGHT_ZH, ...POSTER_MORE, ...CHECKIN_ZH, ...KINDS_ZH, ...CALM_ZH, ...START_ZH, ...DUO_ZH, ...OTHERS_ZH, ...BAND_NEWS, ...SHOWING, ...PLANS, ...HELP_AND_STAFF, ...SETTINGS_AND_POSTER, ...CARDS_AND_HOME, ...WAY_IN, ...PEOPLE, ...MEETING, ...QUIET_AND_SAFE, ...WRISTBAND, ...GUIDE };
