/* Test kịch bản gửi đủ số lượng comment (10 / 25 / 50 / 100 comment) trên Game Pháo Hoa TikTok LIVE */
window.runCommentVolumeTest = async function runCommentVolumeTest(total = 100) {
  const sampleMsgs = [
    'Chúc mừng năm mới 2027!',
    'An khang thịnh vượng',
    'hahaha pháo đẹp quá =))',
    '!mau cauvong',
    'Tài lộc đầy nhà nha cả phòng',
    'Xin chào mọi người',
    'Chúc cả nhà Tết vui vẻ',
    'hihi mèo thần tài ơi',
    'Chúc idol mãi rực rỡ',
    'đm spam test lọc từ cấm'
  ];

  const before = {
    time: Game.time,
    golden: Game.golden,
    coins: Game.stats.coins,
    likes: Game.stats.likes,
    particles: FX.count,
    rockets: FX.rocketCount,
    logCount: document.querySelectorAll('#log div').length
  };

  let errors = [];
  const errHandler = e => errors.push(String(e.message || e));
  window.addEventListener('error', errHandler);

  // Gửi 100 comment liên tiếp từ nhiều người xem (mô phỏng bão comment live thật)
  const checkpoints = [];
  for (let i = 1; i <= total; i++) {
    const uid = 'cmt_user_' + ((i % 25) + 1);
    const uname = 'Viewer ' + ((i % 25) + 1);
    const msg = sampleMsgs[(i - 1) % sampleMsgs.length];
    try {
      Game.onComment({ id: uid, name: uname }, msg);
    } catch (ex) {
      errors.push(ex.message);
    }
    if (i === 10 || i === 25 || i === 50 || i === 100) {
      await new Promise(r => setTimeout(r, 350));
      checkpoints.push({
        sent: i,
        particles: FX.count,
        rockets: FX.rocketCount,
        goldenActive: Game.golden > 0,
        energyChanged: Game.stats.coins !== before.coins || Game.stats.likes !== before.likes
      });
    }
  }

  await new Promise(r => setTimeout(r, 800));
  window.removeEventListener('error', errHandler);

  const after = {
    totalSent: total,
    goldenActive: Game.golden > 0,
    particles: FX.count,
    rockets: FX.rocketCount,
    logRows: document.querySelectorAll('#log div').length,
    mcCaption: Game.MC.capText,
    errors,
    checkpoints
  };
  window.__COMMENT_TEST_RESULT__ = { before, after };
  console.log('[COMMENT_VOLUME_TEST]', JSON.stringify(window.__COMMENT_TEST_RESULT__));
  return window.__COMMENT_TEST_RESULT__;
};
