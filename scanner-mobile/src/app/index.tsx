import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import type { ComponentProps } from "react";
import type {
  FlatList as FlatListInstance,
  ImageSourcePropType,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from "react-native";
import { Redirect } from "expo-router";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { useAuth } from "../services/AuthContext";
import {
  completeOnboarding as saveOnboardingComplete,
  hasCompletedOnboarding,
} from "../services/onboardingStorage";

const COLORS = {
  background: "#F8F7FA",
  white: "#FFFFFF",
  purple: "#230A43",
  purpleDark: "#1B0636",
  gold: "#E5B84B",
  secondary: "#737373",
};

type Slide = {
  label: string;
  title: string;
  subtitle: string;
  image: ImageSourcePropType;
  features: readonly {
    icon: ComponentProps<typeof MaterialCommunityIcons>["name"];
    text: string;
  }[];
};

const SLIDES: readonly Slide[] = [
  {
    label: "On-demand intraoral scanning",
    title: "Book an intraoral scanner in 30 seconds",
    subtitle:
      "Pick a 30-minute slot between patients for your clinic or dental lab—no phone calls or waiting.",
    image: require("../../assets/images/3D1.jpg"),
    features: [
      { icon: "calendar-clock", text: "30-min slots" },
      { icon: "hospital-building", text: "Clinic or lab" },
      { icon: "phone-off", text: "No phone calls" },
    ],
  },
  {
    label: "CAD/CAM design & restorations",
    title: "Track custom dental restorations",
    subtitle:
      "Real-time updates on Crown, Bridge, Aligner, and Implant cases with digital CAD preview and verification.",
    image: require("../../assets/images/3D1.jpg"),
    features: [
      { icon: "tooth-outline", text: "Restorations" },
      { icon: "cube-scan", text: "CAD preview" },
      { icon: "progress-clock", text: "Live updates" },
    ],
  },
  {
    label: "Instant scanner dispatch",
    title: "Auto-matched GPS dispatch",
    subtitle:
      "Nearest certified operator dispatched instantly to your clinic with advanced intraoral scanner tech.",
    image: require("../../assets/images/3D1.jpg"),
    features: [
      { icon: "map-marker-radius", text: "GPS matching" },
      { icon: "account-check", text: "Certified operator" },
      { icon: "line-scan", text: "Intraoral scanner" },
    ],
  },
];

const AnimatedFlatList = Animated.createAnimatedComponent(FlatList<Slide>);

export default function Index() {
  const { status } = useAuth();
  const { width, height } = useWindowDimensions();
  const carouselWidth = width;
  const contentPadding = 22;
  const shortScreen = height < 680;
  const compactText = height < 640 || width < 360;
  const pageVerticalPadding = Math.min(12, Math.max(8, height * 0.015));
  const carouselRef = useRef<FlatListInstance<Slide>>(null);
  const [scrollX] = useState(() => new Animated.Value(0));
  const [onboardingComplete, setOnboardingComplete] = useState<boolean | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [storageError, setStorageError] = useState<string | null>(null);

  const kenBurns = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(kenBurns, { toValue: 1, duration: 6000, useNativeDriver: true }),
        Animated.timing(kenBurns, { toValue: 0, duration: 6000, useNativeDriver: true }),
      ])
    ).start();
  }, [kenBurns]);

  useEffect(() => {
    let active = true;
    hasCompletedOnboarding()
      .then((complete) => { if (active) setOnboardingComplete(complete); })
      .catch((error: unknown) => {
        console.error("Unable to read onboarding state:", error);
        if (active) { setStorageError("Onboarding preference could not be loaded."); setOnboardingComplete(false); }
      });
    return () => { active = false; };
  }, []);

  const finishOnboarding = useCallback(async () => {
    try { await saveOnboardingComplete(); setOnboardingComplete(true); }
    catch (error) { console.error("Unable to save onboarding state:", error); setStorageError("Could not save your preference. Please try again."); }
  }, []);

  const advanceSlide = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (activeSlide < SLIDES.length - 1) {
      carouselRef.current?.scrollToIndex({ index: activeSlide + 1, animated: true });
      return;
    }
    void finishOnboarding();
  };

  const updateActiveSlide = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (carouselWidth === 0) return;
    const index = Math.round(event.nativeEvent.contentOffset.x / carouselWidth);
    const nextIndex = Math.max(0, Math.min(SLIDES.length - 1, index));
    setActiveSlide((current) => {
      if (current !== nextIndex) { Haptics.selectionAsync(); }
      return current === nextIndex ? current : nextIndex;
    });
  }, [carouselWidth]);

  const handleScroll = useMemo(
    () => Animated.event<NativeScrollEvent>(
      [{ nativeEvent: { contentOffset: { x: scrollX } } }],
      { useNativeDriver: true, listener: updateActiveSlide },
    ),
    [scrollX, updateActiveSlide],
  );

  if (status === "loading" || onboardingComplete === null) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.loading}><ActivityIndicator size="large" color={COLORS.purple} /></View>
      </SafeAreaView>
    );
  }
  if (status === "authenticated") return <Redirect href="/(tabs)/home" />;
  if (onboardingComplete) return <Redirect href={"/auth"} />;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={[styles.page, { paddingTop: pageVerticalPadding, paddingBottom: 10 }]}>
        <View style={[styles.topBar, { marginBottom: 6 }]}>
          <View style={styles.logoRow}>
            <Image source={require("../../assets/brand/ddd-logo-circle.png")} style={styles.smallLogo} resizeMode="contain" />
            <View><Text style={styles.logoTitle}>Digital Dental</Text><Text style={styles.logoSub}>DENTAL LAB</Text></View>
          </View>
          <Pressable onPress={() => void finishOnboarding()} style={styles.skipButton}><Text style={styles.skipText}>Skip</Text></Pressable>
        </View>

        <AnimatedFlatList
          ref={carouselRef}
          data={SLIDES}
          keyExtractor={(slide) => slide.title}
          horizontal pagingEnabled bounces={false} showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={carouselWidth} snapToAlignment="center" disableIntervalMomentum={true}
          getItemLayout={(_, index) => ({ length: carouselWidth, offset: carouselWidth * index, index })}
          onScroll={handleScroll} onMomentumScrollEnd={updateActiveSlide} scrollEventThrottle={16}
          style={styles.carousel} contentContainerStyle={styles.carouselContent}
          renderItem={({ item: slide, index }) => {
            const pageWidth = Math.max(1, carouselWidth);
            const opacity = scrollX.interpolate({ inputRange: [(index - 1) * pageWidth, index * pageWidth, (index + 1) * pageWidth], outputRange: [0, 1, 0], extrapolate: "clamp" });
            const translateY = scrollX.interpolate({ inputRange: [(index - 1) * pageWidth, index * pageWidth, (index + 1) * pageWidth], outputRange: [24, 0, 24], extrapolate: "clamp" });
            const kenBurnsScale = kenBurns.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });

            return (
              <View style={[styles.slide, { width: carouselWidth, paddingHorizontal: contentPadding }]}>
                <Animated.View style={{ opacity, transform: [{ translateY }], flex: 1 }}>
                  <View style={styles.pill}><View style={styles.pillDot} /><Text style={styles.pillText}>{slide.label}</Text></View>

                  <View style={styles.imageFrame}>
                    <Animated.Image source={slide.image} resizeMode="cover" fadeDuration={0} style={{ width: "100%", height: "100%", borderRadius: 26, transform: [{ scale: kenBurnsScale }] }} />
                    <View style={styles.imageGradient} />
                    <View style={styles.imageBadge}><Text style={styles.imageBadgeText}>{index === 0 ? "30 SEC BOOKING" : index === 1 ? "LIVE TRACKING" : "3D SCAN"}</Text></View>
                    {index === 0 && <View style={styles.swipeHint}><Text style={styles.swipeHintText}>← Swipe →</Text></View>}
                  </View>

                  <View style={styles.featurePanel}>
                    {slide.features.map((feature) => (
                      <View key={feature.text} style={styles.feature}>
                        <MaterialCommunityIcons name={feature.icon} size={22} color={COLORS.gold} />
                        <Text style={styles.featureText}>{feature.text}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={styles.slideCopy}>
                    <Text style={[styles.heroTitle, compactText ? styles.compactHeroTitle : null]}>{slide.title}</Text>
                    <Text style={[styles.heroDescription, compactText ? styles.compactHeroDescription : null]}>{slide.subtitle}</Text>
                  </View>
                </Animated.View>
              </View>
            );
          }}
        />

        <View style={styles.footer}>
          <View style={styles.pagination}>
            {SLIDES.map((_, index) => {
              const scaleX = scrollX.interpolate({ inputRange: [(index - 1) * carouselWidth, index * carouselWidth, (index + 1) * carouselWidth], outputRange: [0.35, 1, 0.35], extrapolate: "clamp" });
              const dotOpacity = scrollX.interpolate({ inputRange: [(index - 1) * carouselWidth, index * carouselWidth, (index + 1) * carouselWidth], outputRange: [0.3, 1, 0.3], extrapolate: "clamp" });
              return <Animated.View key={index} style={[styles.dot, { opacity: dotOpacity, transform: [{ scaleX }] }]} />;
            })}
          </View>

          {storageError ? <Text style={styles.errorText}>{storageError}</Text> : null}

          <Pressable onPress={advanceSlide} style={[styles.continueButton, { height: shortScreen ? 50 : 54 }]}>
            <Text style={styles.continueText}>{activeSlide === SLIDES.length - 1 ? "Get Started" : "Continue"}</Text>
            <Ionicons name="arrow-forward" size={20} color={COLORS.white} style={styles.continueArrow} />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  page: { flex: 1, paddingHorizontal: 0 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 4, paddingBottom: 2, paddingHorizontal: 22 },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  smallLogo: { width: 28, height: 28, borderRadius: 14 },
  logoTitle: { fontSize: 14, fontWeight: "800", color: "#230A43", lineHeight: 17 },
  logoSub: { fontSize: 7.5, fontWeight: "700", color: "#E5B84B", letterSpacing: 2 },
  skipButton: { height: 40, minWidth: 52, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  skipText: { color: COLORS.secondary, fontSize: 14, fontWeight: "700" },
  imageFrame: { height: 240, minHeight: 240, alignItems: "center", justifyContent: "center", marginVertical: 10, overflow: "hidden", borderRadius: 26, backgroundColor: COLORS.purpleDark, borderWidth: 1, borderColor: "rgba(229,184,75,0.35)", shadowColor: "#230A43", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.18, shadowRadius: 18, elevation: 8 },
  imageGradient: { position: "absolute", left: 0, right: 0, bottom: 0, height: 60, backgroundColor: "rgba(27,6,54,0.35)", borderBottomLeftRadius: 26, borderBottomRightRadius: 26 },
  imageBadge: { position: "absolute", left: 14, bottom: 12, backgroundColor: "rgba(255,255,255,0.92)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  imageBadgeText: { color: COLORS.purple, fontSize: 10, fontWeight: "800", letterSpacing: 0.6 },
  swipeHint: { position: "absolute", right: 14, top: 12, backgroundColor: "rgba(0,0,0,0.45)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  swipeHintText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  featurePanel: { flexDirection: "row", paddingVertical: 8, borderRadius: 12, backgroundColor: COLORS.purpleDark },
  feature: { flex: 1, alignItems: "center", paddingHorizontal: 4 },
  featureText: { color: COLORS.white, fontSize: 11, fontWeight: "700", textAlign: "center", marginTop: 5, lineHeight: 13, minHeight: 26 },
  pill: { alignSelf: "center", maxWidth: "100%", minHeight: 32, flexDirection: "row", alignItems: "center", borderRadius: 8, backgroundColor: COLORS.purpleDark, paddingHorizontal: 14, paddingVertical: 5 },
  pillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.gold, marginRight: 8 },
  pillText: { color: COLORS.gold, fontSize: 11, fontWeight: "800", flexShrink: 1 },
  heroTitle: { color: "#171717", fontSize: 24, lineHeight: 31, fontWeight: "800", textAlign: "center" },
  compactHeroTitle: { fontSize: 22, lineHeight: 28 },
  heroDescription: { color: COLORS.secondary, fontSize: 12.5, lineHeight: 19, textAlign: "center", marginTop: 8 },
  carousel: { flex: 1 },
  carouselContent: { flexGrow: 1 },
  slide: { alignSelf: "stretch", paddingTop: 4, paddingBottom: 4 },
  slideCopy: { alignItems: "center", paddingHorizontal: 6, paddingTop: 12, paddingBottom: 4 },
  compactHeroDescription: { fontSize: 12, lineHeight: 18, marginTop: 6 },
  footer: { paddingHorizontal: 22, paddingTop: 6, paddingBottom: 4, backgroundColor: COLORS.background },
  pagination: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginBottom: 10 },
  dot: { width: 26, height: 7, borderRadius: 4, backgroundColor: COLORS.purple, marginRight: 8 },
  errorText: { color: "#B42318", fontSize: 12, marginTop: 4, textAlign: "center" },
  continueButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", borderRadius: 16, backgroundColor: COLORS.purple },
  continueText: { color: COLORS.white, fontSize: 15, fontWeight: "800" },
  continueArrow: { marginLeft: 8 },
});