/**
 * 글자 입력·복사 창 (백업 코드용). 캔버스 위에 HTML 창을 잠깐 띄운다.
 * 폰에서 붙여넣기·길게 눌러 복사를 쓰려면 실제 입력칸이 필요하기 때문.
 */
import { theme } from '../themes';
import { FONT } from './ui';

const P = theme.palette;

export interface TextDialogOptions {
  title: string;
  value?: string;
  placeholder?: string;
  readOnly?: boolean;
  okLabel: string;
  cancelLabel?: string;
  /** 한 줄 입력칸 (닉네임, 그룹 코드) */
  singleLine?: boolean;
  maxLength?: number;
}

/** 확인을 누르면 입력한 글자, 취소하면 null */
export function showTextDialog(o: TextDialogOptions): Promise<string | null> {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.style.cssText =
      'position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;background:rgba(5,8,18,0.75)';
    const box = document.createElement('div');
    box.style.cssText = `width:min(88vw,520px);background:#1f2742;border:3px solid ${P.css.subText};border-radius:16px;padding:18px;font-family:${FONT};color:#fff;box-sizing:border-box`;
    const h = document.createElement('div');
    h.textContent = o.title;
    h.style.cssText = 'font-size:20px;font-weight:800;margin-bottom:12px;text-align:center';
    const ta: HTMLTextAreaElement | HTMLInputElement = o.singleLine ? document.createElement('input') : document.createElement('textarea');
    if (o.maxLength) ta.maxLength = o.maxLength;
    ta.value = o.value ?? '';
    ta.placeholder = o.placeholder ?? '';
    ta.readOnly = o.readOnly === true;
    ta.spellcheck = false;
    ta.style.cssText = o.singleLine
      ? 'width:100%;height:56px;box-sizing:border-box;font-size:22px;font-weight:700;text-align:center;border-radius:10px;border:2px solid #4b5a85;background:#0c1020;color:#e8eeff;padding:8px'
      : 'width:100%;height:150px;box-sizing:border-box;font-size:13px;font-family:monospace;word-break:break-all;border-radius:10px;border:2px solid #4b5a85;background:#0c1020;color:#e8eeff;padding:10px;resize:none';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px;margin-top:14px';
    const btn = (label: string, primary: boolean) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = `flex:1;height:52px;border-radius:12px;border:2px solid #fff;font-size:18px;font-weight:800;font-family:${FONT};color:#fff;background:${primary ? '#ff9a3c' : '#2b3a63'}`;
      return b;
    };
    const close = (v: string | null) => {
      wrap.remove();
      resolve(v);
    };
    if (o.cancelLabel) {
      const c = btn(o.cancelLabel, false);
      c.onclick = () => close(null);
      row.appendChild(c);
    }
    const ok = btn(o.okLabel, true);
    ok.onclick = () => close(ta.value);
    row.appendChild(ok);
    box.append(h, ta, row);
    wrap.appendChild(box);
    // 창을 누른 손가락이 아래 게임 버튼까지 전달되지 않게 막는다
    for (const ev of ['mousedown', 'mouseup', 'touchstart', 'touchend', 'pointerdown', 'pointerup']) {
      wrap.addEventListener(ev, (e) => e.stopPropagation());
    }
    document.body.appendChild(wrap);
    if (o.singleLine) {
      ta.addEventListener('keydown', (e) => {
        if ((e as KeyboardEvent).key === 'Enter') close(ta.value);
      });
    }
    if (o.readOnly || o.singleLine) {
      ta.focus();
      ta.select();
    }
  });
}
