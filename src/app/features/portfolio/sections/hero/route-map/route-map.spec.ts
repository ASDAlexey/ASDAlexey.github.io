import { describe, expect, it } from 'vitest';
import { renderShallow } from 'vitest-auto-spy/angular';

import { RouteMap } from './route-map';
import { HUB_LABEL_OFFSET, ROUTE_HUB, ROUTE_LEGS, ROUTE_MAP_VIEWBOX } from './route-map.constant';

describe(RouteMap, () => {
  it('places the hub caption below the hub marker', () => {
    const { component } = renderShallow(RouteMap);

    expect({ viewBox: component.viewBox, hub: component.hub, hubLabelY: component.hubLabelY }).toStrictEqual({
      viewBox: ROUTE_MAP_VIEWBOX,
      hub: ROUTE_HUB,
      hubLabelY: ROUTE_HUB.y + HUB_LABEL_OFFSET,
    });
  });

  it('hands every leg its own arc as the offset-path of its runner', () => {
    const { component } = renderShallow(RouteMap);

    expect(component.legs).toStrictEqual(ROUTE_LEGS.map((leg) => ({ ...leg, offsetPath: `path('${leg.d}')` })));
  });
});
