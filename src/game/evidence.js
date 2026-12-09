/**
 * Player-facing explanation of why a call was right, from scenario.evidence.
 * @param {object} sc scenario
 * @returns {string}
 */
export function evidenceText(sc) {
  const e = sc.evidence;
  const cm = (v) => `${Math.abs(v).toFixed(1)}cm`;
  switch (e.kind) {
    case 'zone': {
      const where = { in: '몸쪽', out: '바깥쪽', high: '높은 쪽', low: '낮은 쪽' }[e.edge];
      return e.marginCm <= 0
        ? `공이 존 ${where} 끝에 ${cm(e.marginCm)} 걸쳤습니다 (공 일부만 걸쳐도 스트라이크)`
        : `공이 존 ${where}에서 ${cm(e.marginCm)} 벗어났습니다`;
    }
    case 'swing':
      return `배트 회전 ${e.angle.toFixed(0)}° — 기준 ${e.threshold}°(홈플레이트 앞) ${e.angle >= e.threshold ? '넘음 → 스윙' : '미달 → 노스윙'}`;
    case 'timing':
      if (!e.tagConnects) return '태그가 주자에 닿지 않았습니다 → 세이프';
      return e.diffMs < 0
        ? `태그가 주자 발보다 ${Math.abs(e.diffMs).toFixed(0)}ms 빨랐습니다`
        : `주자 발이 태그보다 ${e.diffMs.toFixed(0)}ms 빨랐습니다`;
    case 'line':
      return e.perpCm <= 0
        ? `${e.ground ? '베이스 통과 지점' : '낙구 지점'}이 라인에 ${cm(e.perpCm)} 안쪽 — 라인은 페어`
        : `${e.ground ? '베이스 통과 지점' : '낙구 지점'}이 라인 밖 ${cm(e.perpCm)}`;
    case 'pole':
      return e.perpCm <= 0
        ? `펜스 통과 시 폴에서 ${cm(e.perpCm)} 안쪽 — 폴은 페어 → 홈런`
        : `펜스 통과 시 폴 바깥 ${cm(e.perpCm)} → 파울`;
    case 'mitt':
      return e.gapCm <= 0 ? `포수 미트가 배트에 닿았습니다 (${cm(e.gapCm)} 겹침) → 타자 1루` : `미트와 배트 사이 ${cm(e.gapCm)} — 접촉 없음`;
    case 'lane':
      return e.overlapCm > 0 ? `타자가 포수 송구 라인을 ${cm(e.overlapCm)} 침범 → 타자 아웃` : `타자가 송구 라인 밖 ${cm(e.overlapCm)} — 방해 없음`;
    default:
      return '';
  }
}
