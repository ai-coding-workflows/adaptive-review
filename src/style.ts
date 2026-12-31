/** Turns the colors around, starting with what the system is set to. Works without a script, so it only lasts as long as the page is open. */
export const THEME_SWITCH = `<label class="theme" title="Switch between light and dark"><input type="checkbox" id="theme" aria-label="Switch between light and dark"><i></i></label>`;
export const THEME_STYLE = `
@media(prefers-color-scheme:light){:root:has(#theme:checked){color-scheme:dark}}
@media(prefers-color-scheme:dark){:root:has(#theme:checked){color-scheme:light}}
.theme{float:right;position:relative;margin:0 0 4px 16px;padding:6px;border-radius:6px;cursor:pointer}.theme:hover{background:var(--band)}.theme input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
.theme i{display:block;box-sizing:border-box;width:16px;height:16px;border:1.5px solid var(--soft);border-radius:50%;background:linear-gradient(90deg,var(--soft) 50%,transparent 0)}.theme:has(:checked) i{transform:rotate(180deg)}.theme:has(:focus-visible){outline:2px solid var(--link);outline-offset:1px}
@media(forced-colors:active){.theme{display:none}}@media print{.theme{display:none}}
`;

/** Colors: amber for new, blue for changed, an amber outline for moved here, a gray outline for the place left, hatched gray for deleted, red only for required spots. */
export const STYLE = `
:root{color-scheme:light dark;--page:light-dark(#fff,#15171a);--text:light-dark(#191919,#e8e8e8);--soft:light-dark(#5f5f5f,#a9adb3);--line:light-dark(#efefef,#2a2d32);
--band:light-dark(#f1f3f5,#23262b);--hover:light-dark(#f6f8fa,#1e2125);--mark:light-dark(#fff3c4,#4b3d08);--read:light-dark(#b3123c,#ff8ba3);--link:light-dark(#1f5fc4,#8ab6ff);
--new:light-dark(#c98500,#d99a1c);--changed:light-dark(#2a6fdb,#4a8cf0);--gone:light-dark(#8a8a8a,#9a9a9a);--gap:light-dark(#e3e3e3,#33363b);
--new-text:light-dark(#855500,#e3a83a);--changed-text:light-dark(#1f5fc4,#8ab6ff);--states:calc(var(--marks,1)*(var(--mark-width,44px) + 8px) - 8px)}
body{font:15px/1.45 system-ui,sans-serif;color:var(--text);background:var(--page);max-width:1120px;margin:28px auto;padding:0 20px}
h1{font-size:21px;margin:0 0 4px;overflow-wrap:anywhere}h2{font-size:16px;margin:28px 0 6px}p{margin:4px 0}small,.facts,.n,.more,.legend{color:var(--soft)}.facts b{color:var(--text)}.facts a{color:inherit}small{font-size:12.5px}
a{color:var(--link);text-underline-offset:3px}main{margin-top:10px}ul{margin:0;padding:0;list-style:none}
.warning{border:2px solid var(--read);padding:6px 10px;margin:8px 0}.warning b{color:var(--read)}
.row{display:grid;grid-template-columns:minmax(0,1fr) 200px 104px var(--states) 82px 112px;gap:12px;align-items:center;min-height:32px;border-bottom:1px solid var(--line)}
summary{cursor:pointer;list-style:none}summary::-webkit-details-marker{display:none}summary.row:hover,.file:hover{background:var(--hover)}
.name{display:flex;align-items:baseline;overflow-wrap:anywhere;padding-left:calc((var(--depth,0) + var(--extra,0))*20px)}.name>span{min-width:0}.scale{font-size:12.5px;color:var(--soft)}
.name::before{content:"";flex:none;width:17px}summary .name::before{box-sizing:border-box;width:9px;height:9px;border:4.5px solid transparent;border-left:6px solid var(--soft);border-right:0;margin:0 5px 0 3px}
details[open]>summary .name::before{transform:rotate(90deg)}
.bar{display:flex;gap:1px;height:13px}.bar i,.legend i{border-radius:2px;flex:none;box-sizing:border-box}.bar i{min-width:3px}.bar .moved,.bar .away{min-width:8px}.legend i{display:inline-block;width:11px;height:11px;margin-right:6px}.legend span{margin-right:18px;font-size:13px}
i.new{background:var(--new)}i.changed{background:var(--changed)}i.moved{border:2px solid var(--new)}i.away{border:2px dotted var(--gone)}i.deleted{background:repeating-linear-gradient(135deg,var(--gone) 0 2px,var(--gap) 2px 5px)}
.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.size{display:block;line-height:1.2}
.marks{display:grid;grid-template-columns:repeat(var(--marks,1),var(--mark-width,44px));gap:8px;font-size:13px;font-variant-numeric:tabular-nums;white-space:nowrap}.marks>span{text-align:right}.legend b,.marks b{font-weight:700}
.marks>.new,.marks>.moved,b.new,b.moved{color:var(--new-text)}.marks>.changed,b.changed{color:var(--changed-text)}.marks>.deleted,.marks>.away,b.deleted,b.away{color:var(--soft)}
.file .bar i:not(.moved,.away){min-width:6px}
html{scroll-padding-top:36px}.head{position:sticky;top:0;z-index:1;align-items:end;min-height:0;padding:4px 0;background:var(--page);font-size:12.5px;color:var(--soft)}.head .marks{gap:0 8px}.head [title]{cursor:help}.head b{font-size:15px;line-height:1.25;text-align:right}.head .moved,.head .away{font-size:18px;line-height:1.05}.from{display:inline-block}.from a,.spot small a,.why small a{color:inherit}.gone .name{color:var(--soft)}
.file .name a{color:inherit;text-decoration:none}.file .name a:hover{text-decoration:underline}
.more{font-size:13px;padding:5px 0}.more>summary:hover{text-decoration:underline}.more>summary::before{content:"▸ "}.more[open]>summary::before{content:"▾ "}
.about .plain{display:block;white-space:pre-wrap}.about{margin:12px 0;padding:0;border:1px solid var(--gap);border-radius:6px;overflow:hidden}.about>summary{font-size:15px;font-weight:600;color:var(--text);background:var(--band);padding:8px 12px}.about>summary:hover{background:var(--hover)}
.more.about>summary::before{content:"▸";display:inline-block;width:.75em;margin-right:.4em;text-align:center;color:var(--link)}.about[open]>summary::before{transform:rotate(90deg)}
@media(prefers-reduced-motion:no-preference){.about{interpolate-size:allow-keywords}.about>summary::before{transition:transform .2s ease}.about::details-content{height:0;opacity:0;overflow:clip;transition:height .2s ease,opacity .2s ease,content-visibility .2s allow-discrete}.about[open]::details-content{height:auto;opacity:1}}
.about>div{overflow-wrap:anywhere;font-size:14.5px;max-height:min(60vh,520px);overflow:auto;color:var(--text);padding:6px 14px 10px}
.about>div>:not(table,pre,details),.about div details>:not(table,pre,details){max-width:80ch}.about .plain{padding-right:max(14px,100% - 80ch)}.about h3{font-size:15.5px;margin:12px 0 4px}.about h4{font-size:14.5px;margin:10px 0 4px}.about p{margin:6px 0}.about ul,.about ol{padding-left:24px;margin:6px 0}.about ul{list-style:disc}.about code,.about pre{font:13px/1.45 ui-monospace,monospace;background:var(--band);border-radius:3px}.about code{padding:1px 4px}.about pre{padding:8px 10px;overflow:auto}.about pre code{padding:0}
.about blockquote{margin:6px 0;padding-left:12px;border-left:3px solid var(--gap);color:var(--soft)}.about table{border-collapse:collapse}.about th,.about td{border:1px solid var(--gap);padding:3px 8px;text-align:left}.about div summary::before{content:"▸ "}.about div [open]>summary::before{content:"▾ "}
.measure{display:flex;flex-wrap:wrap;gap:16px 40px;align-items:flex-start;margin:14px 0 16px}.total{flex:1 1 380px;max-width:480px}.total>p:first-child{font-size:16px}.total b{font-size:21px;font-weight:650}
.ruler{margin:6px 0}.ruler div{height:9px;border-radius:2px;background:linear-gradient(90deg,var(--gap) calc(100% - 1px),var(--page) 0) 0/calc(100%/6) 100%}.ruler i{display:block;height:100%;border-radius:2px;background:var(--text)}.beyond i{clip-path:polygon(0 0,calc(100% - 9px) 0,100% 50%,calc(100% - 9px) 100%,0 100%)}.ruler p{display:flex;justify-content:space-between;font-size:11.5px;color:var(--soft);margin:3px 0 0}.ruler span{width:0;white-space:nowrap;display:flex;justify-content:center}.ruler span:first-child{justify-content:flex-start}.ruler span:last-child{justify-content:flex-end}
dl{display:flex;flex-wrap:wrap;gap:12px 28px;margin:0}dl div{display:flex;flex-direction:column}dt{order:1;font-size:12.5px;color:var(--soft)}dd{margin:0;font-size:21px;font-weight:650;line-height:1.25}.note{order:2;font-size:12.5px;font-weight:400;color:var(--soft)}
.next{position:relative;margin-top:-33px;padding:0;pointer-events:none}.next>*{pointer-events:auto}.next>summary{width:max-content;min-width:112px;height:32px;line-height:32px;margin-left:auto;text-align:right;white-space:nowrap}
.in{display:flow-root}.plain{display:none}.row.plain .name{color:var(--soft)}.plain a{color:inherit;text-decoration:none}.plain a:hover{text-decoration:underline}.caption{overflow-wrap:anywhere;color:var(--soft);font-size:13px;font-weight:600;margin:0;padding:8px 0 4px calc(var(--depth,0)*20px + 17px);border-bottom:1px solid var(--line)}
.in:has(>.next[open])>.plain{display:grid}.in:has(>.next[open])>.caption{display:block}
body:has(#by-name:checked) .in{display:flex;flex-direction:column;reading-flow:flex-visual}body:has(#by-name:checked) .in>*{order:var(--o,0)}body:has(#by-name:checked) .in>.next{order:-1}
.fold{--extra:1}.fold .fold{--extra:2}.fold>details>summary,.fold>.item>details>summary{--extra:0}.fold .fold>details>summary,.fold .fold>.item>details>summary{--extra:1}
.tools{display:flex;flex-wrap:wrap;gap:6px 24px;align-items:center;justify-content:space-between}.order{border:0;margin:0;padding:0;display:flex;align-items:center;font-size:13px}.order legend{float:left;padding:0;margin-right:8px;color:var(--soft)}.order label{cursor:pointer}.order input{position:absolute;opacity:0}
.order span{display:block;padding:3px 10px;border:1px solid var(--gap);color:var(--soft)}.order label:first-of-type span{border-radius:5px 0 0 5px}.order label:last-of-type span{border-radius:0 5px 5px 0;border-left:0}.order input:checked+span{background:var(--band);color:var(--text);font-weight:600}.order input:focus-visible+span{outline:2px solid var(--changed);outline-offset:1px}
.item{position:relative}.why{padding:0}.why>summary{position:absolute;top:0;right:124px;width:82px;height:32px;line-height:32px;color:var(--read);font-weight:600;white-space:nowrap}.why ul{border-left:4px solid var(--read);margin:4px 0 8px calc(var(--depth,0)*20px + 17px);padding:2px 10px}.why li{overflow-wrap:anywhere;padding:3px 0}
details[open]+.why{display:none}
.area .name::before{width:17px}
.hidden{position:absolute;left:0;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media(min-width:900.02px){.unit{position:absolute;left:0;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}}
.category>summary{background:var(--band)}.category>summary h2{display:inline;font-size:15px;font-weight:650;margin:0}main>*+*{margin-top:18px}main>.head+*{margin-top:2px}
.spot>a{overflow-wrap:anywhere}
.spot{border-left:4px solid var(--read);padding-left:10px;margin:10px 0}.spot b{font-weight:600}.spot ul{font-size:13.5px}
:target{background:var(--mark)}[id]{scroll-margin-top:30vh}
:focus-visible{outline:2px solid var(--changed);outline-offset:-2px}
@media(max-width:1060px){.row{grid-template-columns:minmax(0,1fr) 110px 104px var(--states) 82px 112px}}
@media(max-width:900px){.row{grid-template-columns:minmax(0,1fr) 54px 104px;gap:0 8px;padding:3px 0}.marks{grid-column:1/-1;grid-template-columns:none;justify-content:start;gap:16px;padding-left:calc(var(--depth,0)*20px + 17px)}.head{display:none}.scale{visibility:hidden}.why>summary{position:static;width:auto;height:auto;line-height:1.45;padding:4px 0 4px calc(var(--depth,0)*20px + 17px)}
.next{margin-top:0}.next>summary{width:auto;height:auto;line-height:1.45;text-align:left;padding:4px 0 4px calc(var(--depth,0)*20px + 17px)}}
@media(forced-colors:active){.bar i,.legend i{forced-color-adjust:none}}
`;
