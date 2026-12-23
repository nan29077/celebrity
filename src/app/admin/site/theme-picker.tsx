"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { getTowerTheme, themes } from "@/app/tower-data";
import "./theme-picker.css";

export function ThemePicker({ initial }: { initial?: string }) {
  const [chosen, setChosen] = useState(() => getTowerTheme(initial));
  return (
    <fieldset className="site-themes">
      <legend className="text-lg font-bold">빌딩 테마</legend>
      <p>테마를 선택하고 ‘빌딩 설정 저장’을 누르면 모든 방문자에게 같은 테마가 적용됩니다.</p>
      <div className="site-palette">
        <figure style={{backgroundColor: chosen.tint}}>
          <img src={"/building/" + chosen.id + "/wide.webp"} style={{objectPosition: chosen.center + "% center"}} alt="" />
          <figcaption aria-live="polite"><small>미리보기</small>{chosen.name}</figcaption>
        </figure>
        <div className="site-swatches">
          {themes.map(theme => (
            <label key={theme.id}>
              <input type="radio" name="theme" value={theme.id} className="sr-only"
                checked={chosen === theme} onChange={() => setChosen(theme)} />
              <img src={"/building/" + theme.id + "/preview.webp"} alt="" width={440} height={248} />
              <span>{theme.name}</span>
              {chosen === theme && <i><Check size={13} strokeWidth={3} /></i>}
            </label>
          ))}
        </div>
      </div>
    </fieldset>
  );
}
