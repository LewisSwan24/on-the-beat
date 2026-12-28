// Traditional Chinese, made from the Simplified in zh.js as it is asked for, so there is one Chinese to keep right and
// not two. It covers the characters and words zh.js uses and is not a converter for text in general: what somebody typed
// is never put through it. scripts/hant-check.mjs says which characters of zh.js it does not know.

// Words said differently there, or whose characters go two ways. The longest that fits wins.
const WORDS = {
  主屏幕: '主畫面', 屏幕: '螢幕', 网络: '網路', 视频: '影片', 信息: '訊息', 信号: '訊號', 链接: '連結', 二维码: 'QR 碼', 设置: '設定', 保存: '儲存',
  添加: '加入', 登录: '登入', 应用: '應用程式', 重启: '重新啟動', 刷新: '重新整理', 搜索: '搜尋', 回复: '回覆', 复制: '複製', 重复: '重複', 联系: '聯絡', 关系: '關係', 合并: '合併',
  设备: '裝置', 退出登录: '登出', 打印: '列印', 锁屏: '鎖定螢幕', 拉黑: '封鎖', 屏蔽: '封鎖', 占满: '佔滿', 发送: '傳送', 实用信息: '實用資訊', 菜单: '選單', 吧台: '吧檯',
};
const FROM = '“”‘’专丢两为举么乐习于亲仅从们会传体侧俩儿关兴册写决况冷准减几击则刚创别删办务动势区单厂双发变叠号听启吗员响团围图场声处备复够头实对寻将尝尴尽层帮并应开异张弹强当录态扫扰报拥择挂挥换摆摊拨数断无旧时显暂机条来标样检楼欢气没浏灭灯点烁热状环现电画码确碍离种称稳紧红约纳线练组细经结给络绝继续维绿编缘网联胁脸节获蓝补装见视览觉触认让讯记许论设识诉试话询该语说请诺读谁调谢贴费赶车轮载辑输边达过还这进远连迟适选释里钟钱铃链销锁错键镜长门闪闭问间队阵阶险随隐难静页项领频题颜风饮馆马骤麦着松余后东义书买卖个内带挤满捡爱库墙测学广挡较劲纸顺虚拟档归礼顶词晕缠谈笔';
const TO = '「」『』專丟兩為舉麼樂習於親僅從們會傳體側倆兒關興冊寫決況冷準減幾擊則剛創別刪辦務動勢區單廠雙發變疊號聽啟嗎員響團圍圖場聲處備復夠頭實對尋將嘗尷盡層幫並應開異張彈強當錄態掃擾報擁擇掛揮換擺攤撥數斷無舊時顯暫機條來標樣檢樓歡氣沒瀏滅燈點爍熱狀環現電畫碼確礙離種稱穩緊紅約納線練組細經結給絡絕繼續維綠編緣網聯脅臉節獲藍補裝見視覽覺觸認讓訊記許論設識訴試話詢該語說請諾讀誰調謝貼費趕車輪載輯輸邊達過還這進遠連遲適選釋裡鐘錢鈴鏈銷鎖錯鍵鏡長門閃閉問間隊陣階險隨隱難靜頁項領頻題顏風飲館馬驟麥著鬆餘後東義書買賣個內帶擠滿撿愛庫牆測學廣擋較勁紙順虛擬檔歸禮頂詞暈纏談筆';

const chars = new Map([...FROM].map((c, i) => [c, [...TO][i]]));
const words = Object.keys(WORDS).sort((a, b) => b.length - a.length);
const any = new RegExp(words.join('|') + '|[' + FROM + ']', 'g');

/** A line of zh.js in Traditional. Its places ({0!}) and Latin words are left as they are. */
export const toHant = (s) => s.replace(any, (x) => WORDS[x] ?? chars.get(x));
