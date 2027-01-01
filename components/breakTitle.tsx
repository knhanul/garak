/** 제목을 뜻 단위로 끊는다. 조사만 다음 줄로 떨어지지 않게 한다. */
export function breakTitle(t: string) { const m = /^(.*?(?:듣는|연주자들의))\s(.+)$/.exec(t); return m ? <>{m[1]} <br />{m[2]}</> : t; }
