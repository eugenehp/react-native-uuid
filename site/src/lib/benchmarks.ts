// Measured numbers shown on the site (home page and /benchmarks/).

/**
 * React Native 0.89 Release builds of the test app (4.0.0) on an Apple Silicon
 * Mac: iOS simulator and Android emulator. Operations per second; JS uses
 * its native random source.
 */
export const reactNative = [
	{ fn: 'v4()', ios: { js: 250_627, rust: 10_000_000 }, android: { js: 80_192, rust: 1_190_476 } },
	{ fn: 'v7()', ios: { js: 226_244, rust: 10_000_000 }, android: { js: 182_482, rust: 6_250_000 } },
	{
		fn: 'v5(name, DNS)',
		ios: { js: 68_493, rust: 1_428_571 },
		android: { js: 55_866, rust: 909_091 }
	}
];

/** 1,234,567 -> "1.23M", 12,345 -> "12K" */
export const compact = (n: number) =>
	n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n);

/** What @react-native-uuid/rust adds to an app and to node_modules. */
export const sizes = [
	{ what: 'Native library in the Android APK (librnuuidrust.so, JSI glue + Rust)', before: '375 KB', after: '96 KB' },
	{ what: 'Rust code linked into an Android app, per ABI', before: '~330 KB', after: '22–33 KB' },
	{ what: 'Rust code linked into an iOS app', before: '~1.2 MB', after: '~19 KB' },
	{ what: '@react-native-uuid/rust npm package (packed)', before: '16.5 MB', after: '1.1 MB' }
];
