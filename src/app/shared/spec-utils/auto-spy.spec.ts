import { InjectionToken, Service, computed, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { type Observable, map, throwError } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { type Spy, asInstance, asSpy, createAutoMock, createSpyFromClass, expectEmission, mockReadonlyProp } from 'vitest-auto-spy';
import { injectSpy, mockSignalProp, provideAutoSpy, provideAutoSpyForToken } from 'vitest-auto-spy/angular';

interface Profile {
  id: number;
  name: string;
}

interface Analytics {
  track(event: string, payload: Record<string, unknown>): void;
}

const ANALYTICS = new InjectionToken<Analytics>('ANALYTICS');

const ADA: Profile = { id: 7, name: 'Ada' };

@Service()
class ProfileApi {
  readonly region: string = 'eu';
  readonly online$: Observable<boolean> = throwError(() => new Error('The real connection never opens in a spec.'));

  load(id: number): Promise<Profile> {
    return Promise.reject(new Error(`Profile ${id.toString()} is out of reach in a spec.`));
  }

  watch(id: number): Observable<Profile> {
    return throwError(() => new Error(`Profile ${id.toString()} is out of reach in a spec.`));
  }
}

@Service()
class ProfileStore {
  readonly #api = inject(ProfileApi);
  readonly #analytics = inject(ANALYTICS);
  readonly #profile = signal<Profile | null>(null);

  readonly profile = this.#profile.asReadonly();
  readonly greeting = computed(() => `Hello, ${this.profile()?.name ?? 'guest'}`);
  readonly status$ = this.#api.online$.pipe(map((online) => (online ? 'online' : 'offline')));

  async open(id: number): Promise<void> {
    this.#profile.set(await this.#api.load(id));
    this.#analytics.track('profile_opened', { id, region: this.#api.region });
  }

  watchName(id: number): Observable<string> {
    return this.#api.watch(id).pipe(map(({ name }) => name));
  }
}

class ProfileSummary {
  readonly #api: ProfileApi;
  readonly #analytics: Analytics;

  constructor(api: ProfileApi, analytics: Analytics) {
    this.#api = api;
    this.#analytics = analytics;
  }

  async describe(id: number): Promise<string> {
    const { name } = await this.#api.load(id);

    this.#analytics.track('profile_described', { id });

    return `${name} (${this.#api.region})`;
  }
}

describe('vitest-auto-spy showcase', () => {
  describe(ProfileStore, () => {
    let api: Spy<ProfileApi>;
    let analytics: Spy<Analytics>;
    let store: ProfileStore;

    beforeEach(() => {
      TestBed.configureTestingModule({
        providers: [provideAutoSpy(ProfileApi, { observablePropsToSpyOn: ['online$'] }), provideAutoSpyForToken(ANALYTICS)],
      });

      api = injectSpy(ProfileApi);
      analytics = asSpy(TestBed.inject(ANALYTICS));
      mockReadonlyProp(api, 'region', 'us');
      store = TestBed.inject(ProfileStore);
    });

    it('stores the profile the API resolves for that id and reports the visit', async () => {
      api.load.calledWith(ADA.id).resolveWith(ADA);

      await store.open(ADA.id);

      expect(store.profile).toHaveSignalValue(ADA);
      expect(store.greeting).toHaveSignalValue('Hello, Ada');
      expect(analytics.track).toHaveBeenCalledExactlyOnceWith('profile_opened', { id: ADA.id, region: 'us' });
    });

    it('keeps greeting a guest and reports nothing when the API rejects', async () => {
      api.load.rejectWith(new Error('offline'));

      await expect(store.open(ADA.id)).rejects.toThrow('offline');
      expect(store.greeting).toHaveSignalValue('Hello, guest');
      expect(analytics.track).not.toHaveBeenCalled();
    });

    it('derives the greeting from whichever profile is current', () => {
      const profile = mockSignalProp(store, 'profile', ADA);

      expect(store.greeting).toHaveSignalValue('Hello, Ada');

      profile.set(null);

      expect(store.greeting).toHaveSignalValue('Hello, guest');
    });

    it('maps a watched profile to its name', async () => {
      api.watch.calledWith(ADA.id).nextWith(ADA);

      await expect(expectEmission(store.watchName(ADA.id))).resolves.toBe('Ada');
    });

    it.each([
      { online: true, expected: 'online' },
      { online: false, expected: 'offline' },
    ])('reads the connection as $expected when the API reports online: $online', async ({ online, expected }) => {
      api.online$.nextWith(online);

      await expect(expectEmission(store.status$)).resolves.toBe(expected);
    });
  });

  describe(ProfileSummary, () => {
    let api: Spy<ProfileApi>;
    let analytics: Spy<Analytics>;
    let summary: ProfileSummary;

    beforeEach(() => {
      api = createSpyFromClass(ProfileApi);
      analytics = createAutoMock<Analytics>();
      mockReadonlyProp(api, 'region', 'us');
      summary = new ProfileSummary(asInstance(api), asInstance(analytics));
    });

    it('describes the profile loaded for that id with the API region', async () => {
      api.load.calledWith(ADA.id).resolveWith(ADA);

      await expect(summary.describe(ADA.id)).resolves.toBe('Ada (us)');
      expect(analytics.track).toHaveBeenCalledExactlyOnceWith('profile_described', { id: ADA.id });
    });

    it('lets the load failure through without reporting', async () => {
      api.load.calledWith(ADA.id).rejectWith(new Error('offline'));

      await expect(summary.describe(ADA.id)).rejects.toThrow('offline');
      expect(analytics.track).not.toHaveBeenCalled();
    });
  });
});
