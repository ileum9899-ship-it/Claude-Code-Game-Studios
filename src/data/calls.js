/** Player-facing labels for each call id, and per-scenario titles. */
export const CALL_LABELS = {
  strike: '스트라이크',
  ball: '볼',
  swing: '스윙 (스트라이크)',
  noSwing: '노스윙 (볼)',
  out: '아웃',
  safe: '세이프',
  fair: '페어',
  foul: '파울',
  homeRun: '홈런',
  batterInt: '수비방해 (타자 아웃)',
  catcherInt: '타격방해 (타자 1루)',
  noInt: '정상 플레이',
};

export const SCENARIO_TITLES = {
  pitch: '투구 판정',
  checkSwing: '체크 스윙',
  homePlay: '홈 승부',
  fairFoul: '페어 / 파울',
  homeRunFoul: '홈런 / 파울',
  interference: '방해 판정',
};

/** Call shouted on the banner when the player makes it. */
export const CALL_SHOUTS = {
  strike: '스트라이크!', ball: '볼!', swing: '스윙!', noSwing: '노스윙!', out: '아웃!', safe: '세이프!',
  fair: '페어!', foul: '파울!', homeRun: '홈런!', batterInt: '수비방해!', catcherInt: '타격방해!', noInt: '플레이!',
};

/** First-time teaching card per scenario type: how to judge it. */
export const TEACH = {
  pitch: '공의 일부라도 홈플레이트 위 스트라이크 존(무릎 아래 ~ 가슴 사이 높이)을 지나가면 <b>스트라이크</b>, 완전히 벗어나면 <b>볼</b>입니다. 포수 미트 위치가 아니라 플레이트를 지날 때를 보세요.',
  checkSwing: '타자가 배트를 내다 멈췄을 때, 배트 끝이 홈플레이트 앞쪽 가장자리를 넘어 돌아갔으면 <b>스윙</b>(스트라이크), 그 전에 멈췄으면 <b>노스윙</b>입니다.',
  homePlay: '주자의 발이 홈플레이트를 먼저 밟으면 <b>세이프</b>, 포수의 태그가 먼저 닿으면 <b>아웃</b>. 태그가 주자에게 닿지 않으면 세이프입니다. 결정적인 순간은 슬로 모션으로 보여 줍니다.',
  fairFoul: '공이 처음 떨어진 지점이 파울라인 안쪽이거나 <b>선 위</b>면 페어(선은 페어 지역입니다). 땅볼은 1·3루 베이스를 지나는 지점을 봅니다.',
  homeRunFoul: '공이 파울 폴 안쪽으로 펜스를 넘거나 <b>폴에 맞으면</b> 홈런, 폴 바깥으로 넘어가면 파울입니다.',
  interference: '포수 미트가 타자의 스윙에 닿으면 <b>타격방해</b>(타자 1루), 타자가 타석을 벗어나 포수의 송구를 막으면 <b>수비방해</b>(타자 아웃). 둘 다 아니면 정상 플레이입니다.',
};
