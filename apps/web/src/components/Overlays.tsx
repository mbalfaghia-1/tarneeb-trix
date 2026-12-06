import { teamOf, type TarneebState } from '@tarneeb/engine';
import { HUMAN_SEAT } from '../game/useTarneebGame';
import { Confetti } from './Confetti';
import type { T } from '../i18n';

export function GameOverOverlay({
  state,
  onNewGame,
  onExit,
  t,
}: {
  state: TarneebState;
  onNewGame: () => void;
  onExit?: () => void;
  t: T;
}) {
  if (state.winner === null) return null;
  const usTeam = teamOf(HUMAN_SEAT);
  const won = state.winner === usTeam;
  const msg = won ? t('youWin') : t('youLose');

  return (
    <div className="overlay">
      {won && <Confetti />}
      <div className={`panel ${won ? 'win' : 'lose'}`}>
        <div className="crown">{won ? '👑' : ''}</div>
        <div className="panel-title big">{won ? t('victory') : t('defeat')}</div>
        {msg && <p className="panel-msg">{msg}</p>}
        <div className="score-line">
          {t('finalScore', {
            us: state.scores[usTeam],
            them: state.scores[(1 - usTeam) as 0 | 1],
          })}
        </div>
        <button type="button" className="primary-btn" onClick={onNewGame}>
          {t('newGame')}
        </button>
        {onExit && (
          <button type="button" className="secondary-btn" onClick={onExit}>
            {t('menu')}
          </button>
        )}
      </div>
    </div>
  );
}
