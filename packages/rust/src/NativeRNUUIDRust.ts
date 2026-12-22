// Codegen spec for the native module. install() puts the JSI host object at
// globalThis.__RNUUIDRust (on iOS that already happens when the module loads).
import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

export interface Spec extends TurboModule {
  install(): boolean;
}

export default TurboModuleRegistry.get<Spec>('RNUUIDRust');
