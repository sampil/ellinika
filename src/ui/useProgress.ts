import { useEffect, useState } from 'react';
import type { ProfileId } from '../profiles/profiles';
import { focusSet } from '../progress/marks';
import { getEvents, type ReviewEvent } from '../progress/store';
import { computeStates, type ItemState } from '../srs/srs';

export interface Progress {
  events: ReviewEvent[];
  states: Map<string, ItemState>;
  focus: Set<string>;
  now: Date;
}

/** Loads the profile's log; bump `version` to reload after a change. */
export function useProgress(profileId: ProfileId, version = 0): Progress | null {
  const [data, setData] = useState<Progress | null>(null);
  useEffect(() => {
    let alive = true;
    getEvents(profileId).then((events) => {
      if (alive) setData({ events, states: computeStates(events), focus: focusSet(events), now: new Date() });
    });
    return () => {
      alive = false;
    };
  }, [profileId, version]);
  return data;
}
