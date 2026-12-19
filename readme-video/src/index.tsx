import {Composition, registerRoot} from "remotion";
import {T, Tour, total} from "./tour";

registerRoot(() => <Composition id="TOUR" component={Tour} durationInFrames={total(T)} fps={30} width={1920} height={1080} />);
