import {
  ONBOARDING_LEARN_TRACKS,
  pmToolToLearnTrack,
  type LearnLeftMeta,
  type LearnSlide,
} from '../content/onboarding-learn-tracks';

export function resolveLearnSlides(pmTool: string | null): LearnSlide[] {
  const track = pmToolToLearnTrack(pmTool);
  return ONBOARDING_LEARN_TRACKS[track].slides;
}

export function resolveLearnSlide(pmTool: string | null, step: LearnSlide['step']): LearnSlide | undefined {
  return resolveLearnSlides(pmTool).find((s) => s.step === step);
}

export function resolveLearnLeftMeta(
  pmTool: string | null,
  step: LearnSlide['step']
): LearnLeftMeta | undefined {
  const track = pmToolToLearnTrack(pmTool);
  return ONBOARDING_LEARN_TRACKS[track].leftMeta[step];
}
