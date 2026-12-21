/* House Builder — styles of the card (shadow DOM). */
export const CSS = `
:host{display:block}
ha-card{overflow:hidden;border-radius:var(--ha-card-border-radius,16px);background:#0b1120;color:#e6eefc;border:0}
.wrap{position:relative;height:var(--hb-h,80vh);min-height:440px;font-family:var(--ha-font-family-body,Roboto,system-ui,sans-serif);user-select:none;-webkit-user-select:none}
button{font-family:inherit}
.stage{position:absolute;inset:0;isolation:isolate;z-index:0;overflow:hidden}
.stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block;outline:none}
.lbl{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.glass{background:rgba(13,20,38,.62);backdrop-filter:blur(16px) saturate(150%);-webkit-backdrop-filter:blur(16px) saturate(150%);border:1px solid rgba(160,190,255,.16);border-radius:18px;box-shadow:0 12px 34px rgba(0,0,0,.35)}
.tabs{position:absolute;top:16px;left:16px;display:flex;gap:3px;padding:5px;max-width:calc(100% - 32px);overflow:auto;z-index:2}
.tab{border:0;background:transparent;color:#b5c3df;font-size:13px;font-weight:500;padding:9px 13px;border-radius:13px;cursor:pointer;display:flex;align-items:center;gap:6px;white-space:nowrap}
.tab ha-icon{--mdc-icon-size:17px}.tab:hover{color:#fff;background:rgba(255,255,255,.08)}
.tab.on{background:linear-gradient(135deg,#ffc16e,#ff8a3d);color:#2a1606;box-shadow:0 4px 18px rgba(255,150,60,.38)}
.room.info{text-align:left;min-width:130px;max-width:240px;white-space:normal}.room.info b{justify-content:flex-start}.info .rows{display:grid;gap:2px;margin-top:4px}.info .r{display:flex;justify-content:space-between;gap:12px;font-size:11.5px;white-space:nowrap}.info .r span{color:#9fb0cf;overflow:hidden;text-overflow:ellipsis}.info .r i{font-style:normal;font-weight:600;color:#fff}.info .r.on i{color:#4ff0c0}.info .m:empty{display:none}
.room.vals{text-align:left;min-width:130px;max-width:240px;white-space:normal}.room.vals b{justify-content:flex-start}.vals .rows{display:grid;gap:2px;margin-top:4px}.vals .r{display:flex;justify-content:space-between;gap:12px;font-size:11.5px;white-space:nowrap}.vals .r span{color:#9fb0cf;overflow:hidden;text-overflow:ellipsis}.vals .r i{font-style:normal;font-weight:600;color:#fff}.vals .r.on i{color:#4ff0c0}
.valbtn{position:absolute;top:16px;right:16px;z-index:2;padding:9px 12px;border-radius:14px}.valbtn.on{background:rgba(255,180,90,.25);border-color:rgba(255,180,90,.55)}
.row.lnk{cursor:pointer}.row.lnk:hover{background:rgba(255,255,255,.05)}
.room{pointer-events:auto;cursor:pointer;padding:6px 11px;border-radius:12px;background:rgba(9,14,28,.78);border:1px solid rgba(160,190,255,.22);backdrop-filter:blur(8px);font-size:12px;white-space:nowrap;text-align:center;position:relative;color:#e6eefc;transition:border-color .25s,box-shadow .25s,translate .2s}
.room:hover{translate:0 -2px;border-color:rgba(160,190,255,.55)}
.room b{font-weight:600;font-size:12.5px;color:#fff;display:flex;align-items:center;gap:5px;justify-content:center}.room b ha-icon{--mdc-icon-size:15px;color:#9fb6ff}
.room .m{color:#b0bdd8;font-size:11px;margin-top:2px}.room .m:empty{display:none}
.room.lit{border-color:rgba(255,185,100,.65);box-shadow:0 0 20px rgba(255,160,60,.3)}
.room.motion::after{content:'';position:absolute;top:-4px;right:-4px;width:10px;height:10px;border-radius:50%;background:#4ff0c0;box-shadow:0 0 10px #4ff0c0;animation:pulse 1.4s infinite}
@keyframes pulse{50%{opacity:.35}}
.panel{position:absolute;top:76px;left:16px;bottom:16px;width:330px;max-width:calc(100% - 32px);box-sizing:border-box;padding:18px;overflow:auto;transition:transform .35s cubic-bezier(.2,.8,.2,1),opacity .3s;z-index:3}
.panel.hidden{transform:translateX(-24px);opacity:0;pointer-events:none}
.ph{display:flex;justify-content:space-between;align-items:center;gap:10px}.ph h2{margin:0;font-size:21px;font-weight:600}.ph small{color:#8f9dbb;font-size:12px}
.x{background:rgba(255,255,255,.08);border:0;color:#c7d2ea;width:32px;height:32px;border-radius:50%;cursor:pointer;display:grid;place-items:center}
.chips{display:flex;gap:8px;margin:14px 0 8px;flex-wrap:wrap}
.chip{display:flex;align-items:center;gap:6px;padding:7px 11px;border-radius:12px;background:rgba(255,255,255,.07);font-size:13px}.chip ha-icon{--mdc-icon-size:17px;color:#8fb0ff}.chip.act{background:rgba(79,240,192,.15);color:#7ff5cf}
.sec{color:#8494b6;font-size:11px;letter-spacing:.08em;text-transform:uppercase;margin:16px 0 4px}
.row{display:flex;align-items:center;gap:10px;padding:9px 2px;border-top:1px solid rgba(255,255,255,.07)}
.row>ha-icon{--mdc-icon-size:20px;color:#8090b3}.row.on>ha-icon{color:#ffb45c}
.row .n{flex:1;font-size:13.5px;min-width:0}.row .n small{display:block;color:#8494b6;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tg{width:44px;height:25px;border-radius:13px;background:#2a3552;border:0;position:relative;cursor:pointer;transition:.2s;flex:none}
.tg::after{content:'';position:absolute;top:3px;left:3px;width:19px;height:19px;border-radius:50%;background:#c7d2ea;transition:.2s}
.tg.on{background:#ff9d3d}.tg.on::after{left:22px;background:#fff}.tg:disabled{opacity:.35}
.btn{background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.13);color:#e6eefc;border-radius:10px;padding:6px 11px;cursor:pointer;font-size:12.5px;font-weight:500;display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.btn:hover{background:rgba(255,255,255,.16)}.btn ha-icon{--mdc-icon-size:16px}
.btn.armed{background:#ff5d5d;border-color:#ff5d5d;color:#fff}.btn.sq{width:30px;height:30px;padding:0;justify-content:center}
.btn.pri{background:linear-gradient(135deg,#ffc16e,#ff8a3d);color:#2a1606;border:0}.btn.on{background:rgba(255,180,90,.25);border-color:rgba(255,180,90,.55)}
.btn.danger{color:#ff9d9d}.btn:disabled{opacity:.4;cursor:default}
.val{font-variant-numeric:tabular-nums;color:#dbe6ff;font-size:13.5px;white-space:nowrap}.clim{display:flex;align-items:center;gap:6px}
.lb{pointer-events:auto;cursor:pointer;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(9,14,28,.8);border:1px solid rgba(160,190,255,.28);color:#9fb0cf;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;transition:background .2s,box-shadow .2s,border-color .15s}
.lb ha-icon{--mdc-icon-size:17px;pointer-events:none}.lb[data-n]::after{content:attr(data-n);position:absolute;right:-5px;top:-5px;min-width:15px;height:15px;padding:0 3px;box-sizing:border-box;border-radius:8px;background:#2a3550;color:#dfe8ff;font-size:10px;font-weight:600;line-height:15px;text-align:center;border:1px solid rgba(160,190,255,.35)}.lb:hover{border-color:rgba(190,210,255,.85);box-shadow:0 0 0 3px rgba(160,190,255,.28)}.lb.hold{border-color:#fff;box-shadow:0 0 0 6px rgba(160,190,255,.35)}
.lb.on{background:var(--c,#ffbf6e);color:#231705;border-color:rgba(255,255,255,.6);box-shadow:0 0 18px var(--c,#ffa64a)}.lb.on:hover{box-shadow:0 0 0 3px rgba(255,255,255,.35),0 0 18px var(--c,#ffa64a)}.lb.on.hold{box-shadow:0 0 0 6px rgba(255,255,255,.45),0 0 18px var(--c,#ffa64a)}
.lc{padding:0 2px 12px 32px;display:grid;gap:7px}.lc label{display:flex;align-items:center;gap:8px;font-size:11px;color:#8494b6}
.lc input[type=range]{flex:1;accent-color:#ff9d3d;min-width:0}.lc .ct{accent-color:#ffd59a}
.sw{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.sw button{width:22px;height:22px;border-radius:50%;border:1px solid rgba(255,255,255,.35);cursor:pointer;padding:0}
.sw input[type=color]{width:28px;height:24px;border:0;background:none;padding:0;cursor:pointer}
.lc select{flex:1;background:#141c30;color:#e6eefc;border:1px solid rgba(255,255,255,.15);border-radius:8px;padding:4px 6px;font:inherit;font-size:12px}
.cam{width:100%;border-radius:13px;margin-top:6px;display:block;background:#000;aspect-ratio:16/9;object-fit:cover}
.empty{color:#8494b6;font-size:12.5px;padding:8px 2px}
.loading{position:absolute;inset:0;display:grid;place-items:center;color:#8aa0c8;font-size:14px;text-align:center;padding:20px}
.hint{position:absolute;left:18px;bottom:14px;color:#e6eefc;opacity:.7;font-size:11.5px;pointer-events:none;text-shadow:0 1px 3px rgba(0,0,0,.6);z-index:1}
.edbtn{position:absolute;right:16px;bottom:16px;z-index:2}
.toast{position:absolute;left:50%;bottom:20px;transform:translateX(-50%);z-index:9;padding:9px 16px;font-size:13px;border-radius:12px;pointer-events:none;transition:opacity .4s}
/* ---- editor ---- */
.wrap.editing{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr) 330px;grid-template-rows:auto minmax(0,1fr);gap:8px;padding:8px;box-sizing:border-box;background:#070b15}
.wrap.editing .tabs,.wrap.editing .panel,.wrap.editing .hint,.wrap.editing .edbtn,.wrap.editing .valbtn{display:none}
.wrap.editing .stage{position:relative;inset:auto;grid-column:2;grid-row:2;border-radius:12px}
.ed-top{grid-column:1/-1;grid-row:1;display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:7px 9px}
.ed-top .sep{width:1px;height:22px;background:rgba(255,255,255,.14);margin:0 3px}
.ed-top select{background:#141d30;border:1px solid rgba(160,190,255,.22);color:#e6eefc;border-radius:9px;padding:5px 7px;font:inherit;font-size:12.5px}
.ed-top .sp{flex:1}
.ed-plan{grid-column:1;grid-row:2;position:relative;background:#0c1322;border-radius:12px;overflow:hidden}
.ed-plan svg{width:100%;height:100%;display:block;touch-action:none;cursor:default}
.ed-plan svg.pan{cursor:grabbing}.ed-plan svg.draw{cursor:crosshair}
.ed-stat{position:absolute;left:10px;bottom:8px;font-size:11.5px;color:#9fb0cf;pointer-events:none;background:rgba(7,11,21,.7);padding:3px 8px;border-radius:8px}
.ed-help{position:absolute;right:10px;top:8px;font-size:11.5px;color:#cfd9ee;pointer-events:none;background:rgba(7,11,21,.75);padding:5px 9px;border-radius:8px;max-width:60%}
.ed-help:empty{display:none}
.ed-side{grid-column:3;grid-row:2;overflow:auto;padding:12px 14px;font-size:13px}
.ed-side h3{margin:2px 0 8px;font-size:15px;display:flex;align-items:center;gap:6px}
.ed-side h4{margin:14px 0 4px;font-size:11px;color:#8494b6;letter-spacing:.07em;text-transform:uppercase;font-weight:600}
.ed-side label{display:block;color:#8f9dbb;font-size:11px;margin:8px 0 3px}
.ed-side input,.ed-side select,.ed-side textarea{width:100%;box-sizing:border-box;background:#141d30;border:1px solid rgba(160,190,255,.22);color:#e6eefc;border-radius:8px;padding:5px 7px;font:inherit;font-size:12.5px}
.ed-side input[type=color]{padding:1px 2px;height:29px}.ed-side input[type=checkbox]{width:auto}
.g2{display:grid;grid-template-columns:1fr 1fr;gap:0 8px}.g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:0 6px}
.ed-card{border:1px solid rgba(160,190,255,.14);border-radius:10px;padding:4px 9px 9px;margin:8px 0;background:rgba(255,255,255,.025)}
.ed-card.sel{border-color:rgba(255,170,80,.6)}
.ed-card .hd{display:flex;align-items:center;gap:6px;justify-content:space-between;margin-top:4px;font-size:12.5px;font-weight:600}
.ed-list{display:flex;flex-direction:column;gap:2px}
.ed-item{display:flex;align-items:center;gap:7px;padding:5px 7px;border-radius:8px;cursor:pointer;font-size:12.5px}
.ed-item:hover{background:rgba(255,255,255,.06)}.ed-item ha-icon{--mdc-icon-size:16px;color:#8fb0ff}.ed-item small{color:#8494b6;margin-left:auto}
.cat{display:grid;grid-template-columns:repeat(2,1fr);gap:5px}
.cat .ed-item{background:rgba(255,255,255,.04)}
.chk{display:flex;gap:10px;flex-wrap:wrap;margin-top:3px}.chk label{display:flex;gap:4px;align-items:center;margin:0;color:#cfd9ee;font-size:12px}
.muted{color:#8494b6;font-size:11.5px;line-height:1.45}
.ents .ent{display:grid;grid-template-columns:1fr 1fr 26px;gap:4px;margin:3px 0}
@media (max-width:900px){.wrap.editing{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) minmax(0,42%)}
 .wrap.editing .stage{display:none}.wrap.editing.show3d .stage{display:block;grid-column:1;grid-row:2}.wrap.editing.show3d .ed-plan{display:none}
 .ed-side{grid-column:1;grid-row:3}.ed-plan{grid-column:1}}
@media (max-width:760px){.valbtn span{display:none}.panel{left:8px;right:8px;width:auto;top:66px;bottom:8px}.tabs{left:8px;top:8px}.tab span{display:none}.hint{display:none}}
`;
