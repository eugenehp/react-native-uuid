// Measured numbers shown on the site (home page and /benchmarks/).

/**
 * React Native 0.89 Release builds of the test app (4.0.0) on an Apple Silicon
 * Mac: iOS simulator and Android emulator. Operations per second; JS uses
 * its native random source.
 */
export const reactNative = [
	{ fn: 'v4()', iosJs: '251K', iosRust: '10.0M', androidJs: '80K', androidRust: '1.19M' },
	{ fn: 'v7()', iosJs: '226K', iosRust: '10.0M', androidJs: '182K', androidRust: '6.25M' },
	{ fn: 'v5(name, DNS)', iosJs: '68K', iosRust: '1.43M', androidJs: '56K', androidRust: '909K' }
];

/** What @react-native-uuid/rust adds to an app and to node_modules. */
export const sizes = [
	{ what: 'Native library in the Android APK (librnuuidrust.so, JSI glue + Rust)', before: '375 KB', after: '96 KB' },
	{ what: 'Rust code linked into an Android app, per ABI', before: '~330 KB', after: '22–33 KB' },
	{ what: 'Rust code linked into an iOS app', before: '~1.2 MB', after: '~19 KB' },
	{ what: '@react-native-uuid/rust npm package (packed)', before: '16.5 MB', after: '1.1 MB' }
];
