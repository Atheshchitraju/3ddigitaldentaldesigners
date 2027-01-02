// import React, { useCallback, useEffect, useState } from "react";
// import {
//   ActivityIndicator,
//   Linking,
//   Pressable,
//   RefreshControl,
//   SafeAreaView,
//   ScrollView,
//   StatusBar,
//   StyleSheet,
//   Text,
//   View,
// } from "react-native";

// import {
//   Poppins_400Regular,
//   Poppins_500Medium,
//   Poppins_600SemiBold,
//   Poppins_700Bold,
//   Poppins_800ExtraBold,
//   useFonts,
// } from "@expo-google-fonts/poppins";

// import { Scanner, scannerApi } from "../../services/api";

// /* =========================================================
//    COLORS
//    ========================================================= */

// const COLORS = {
//   background: "#FAF9FC",
//   white: "#FFFFFF",
//   lavender: "#F6F0FA",

//   purple: "#230A43",
//   purpleDark: "#1B0636",
//   purpleDeep: "#1B0636",
//   purpleLight: "#603E7B",
//   purpleSoft: "#F6F0FA",

//   gold: "#E5B84B",
//   goldLight: "#F4CE6A",
//   goldSoft: "#F8F1D8",

//   text: "#211A24",
//   textSecondary: "#746B78",
//   textLight: "#9B929F",

//   border: "#E8E1EA",
//   borderPurple: "#E8DDF0",

//   green: "#159A62",
//   greenSoft: "#E8F7F0",

//   blue: "#3978D8",
//   blueSoft: "#EAF2FF",

//   orange: "#C58A18",
//   orangeSoft: "#FFF7E2",

//   red: "#D94B63",
//   redSoft: "#FDECEF",
// };

// /* =========================================================
//    HELPERS
//    ========================================================= */

// function getStatusColor(
//   status?: Scanner["status"],
// ) {
//   switch (status) {
//     case "Available":
//       return COLORS.green;

//     case "Assigned":
//       return COLORS.purple;

//     case "On The Way":
//       return COLORS.blue;

//     case "Reached":
//       return COLORS.green;

//     case "Offline":
//       return COLORS.red;

//     default:
//       return COLORS.textLight;
//   }
// }

// function getStatusBackground(
//   status?: Scanner["status"],
// ) {
//   switch (status) {
//     case "Available":
//       return COLORS.greenSoft;

//     case "Assigned":
//       return COLORS.purpleSoft;

//     case "On The Way":
//       return COLORS.blueSoft;

//     case "Reached":
//       return COLORS.greenSoft;

//     case "Offline":
//       return COLORS.redSoft;

//     default:
//       return COLORS.background;
//   }
// }

// function getBatteryColor(
//   battery?: number,
// ) {
//   if (battery === undefined) {
//     return COLORS.textLight;
//   }

//   if (battery <= 20) {
//     return COLORS.red;
//   }

//   if (battery <= 40) {
//     return COLORS.orange;
//   }

//   return COLORS.green;
// }

// /* =========================================================
//    MAIN SCREEN
//    ========================================================= */

// export default function ScannersScreen() {
//   const [fontsLoaded] = useFonts({
//     PoppinsRegular: Poppins_400Regular,
//     PoppinsMedium: Poppins_500Medium,
//     PoppinsSemiBold: Poppins_600SemiBold,
//     PoppinsBold: Poppins_700Bold,
//     PoppinsExtraBold: Poppins_800ExtraBold,
//   });

//   const [scanners, setScanners] =
//     useState<Scanner[]>([]);

//   const [loading, setLoading] =
//     useState(true);

//   const [refreshing, setRefreshing] =
//     useState(false);

//   const [error, setError] =
//     useState("");

//   /* =======================================================
//      LOAD SCANNERS
//      ======================================================= */

//   const loadScanners = useCallback(
//     async () => {
//       try {
//         const data =
//           await scannerApi.getScanners();

//         setError("");
//         setScanners(
//           Array.isArray(data)
//             ? data
//             : [],
//         );
//       } catch (err) {
//         console.error(
//           "Scanner loading error:",
//           err,
//         );

//         setError(
//           "Unable to load scanners. Please try again.",
//         );
//       } finally {
//         setLoading(false);
//       }
//     },
//     [],
//   );

//   /* =======================================================
//      INITIAL LOAD
//      ======================================================= */

//   useEffect(() => {
//     void Promise.resolve().then(() => loadScanners());
//   }, [loadScanners]);

//   /* =======================================================
//      REFRESH
//      ======================================================= */

//   const handleRefresh =
//     async () => {
//       setRefreshing(true);

//       try {
//         await loadScanners();
//       } finally {
//         setRefreshing(false);
//       }
//     };

//   /* =======================================================
//      MAP
//      ======================================================= */

//   const openScannerLocation =
//     async (
//       scanner: Scanner,
//     ) => {
//       if (
//         scanner.latitude ===
//           undefined ||
//         scanner.longitude ===
//           undefined ||
//         scanner.latitude === 0 ||
//         scanner.longitude === 0
//       ) {
//         return;
//       }

//       const url =
//         `https://www.google.com/maps/search/?api=1&query=` +
//         `${scanner.latitude},${scanner.longitude}`;

//       try {
//         await Linking.openURL(
//           url,
//         );
//       } catch (err) {
//         console.error(
//           "Map error:",
//           err,
//         );
//       }
//     };

//   /* =======================================================
//      FONTS LOADING
//      ======================================================= */

//   if (!fontsLoaded) {
//     return (
//       <View
//         style={
//           styles.fontLoading
//         }
//       >
//         <ActivityIndicator
//           color={
//             COLORS.purple
//           }
//         />
//       </View>
//     );
//   }

//   /* =======================================================
//      LOADING
//      ======================================================= */

//   if (loading) {
//     return (
//       <SafeAreaView
//         style={
//           styles.safeArea
//         }
//       >
//         <StatusBar
//           barStyle="dark-content"
//           backgroundColor={
//             COLORS.background
//           }
//         />

//         <View
//           style={
//             styles.loadingContainer
//           }
//         >
//           <View
//             style={
//               styles.loadingLogo
//             }
//           >
//             <Text
//               style={
//                 styles.loadingLogoText
//               }
//             >
//               3D
//             </Text>
//           </View>

//           <ActivityIndicator
//             size="small"
//             color={
//               COLORS.purple
//             }
//           />

//           <Text
//             style={
//               styles.loadingText
//             }
//           >
//             Loading scanner network...
//           </Text>
//         </View>
//       </SafeAreaView>
//     );
//   }

//   /* =======================================================
//      COUNTS
//      ======================================================= */

//   const availableCount =
//     scanners.filter(
//       (scanner) =>
//         scanner.status ===
//         "Available",
//     ).length;

//   const activeCount =
//     scanners.filter(
//       (scanner) =>
//         scanner.status !==
//         "Offline",
//     ).length;

//   /* =======================================================
//      UI
//      ======================================================= */

//   return (
//     <SafeAreaView
//       style={
//         styles.safeArea
//       }
//     >
//       <StatusBar
//         barStyle="dark-content"
//         backgroundColor={
//           COLORS.background
//         }
//       />

//       <ScrollView
//         showsVerticalScrollIndicator={
//           false
//         }
//         refreshControl={
//           <RefreshControl
//             refreshing={
//               refreshing
//             }
//             onRefresh={
//               handleRefresh
//             }
//             tintColor={
//               COLORS.purple
//             }
//           />
//         }
//         contentContainerStyle={
//           styles.container
//         }
//       >
//         {/* =================================================
//             HEADER
//             ================================================= */}

//         <View
//           style={
//             styles.header
//           }
//         >
//           <View
//             style={
//               styles.headerText
//             }
//           >
//             <Text
//               style={
//                 styles.eyebrow
//               }
//             >
//               DIGITAL DENTAL DESIGNERS
//             </Text>

//             <Text
//               style={
//                 styles.title
//               }
//             >
//               Scanner Network
//             </Text>

//             <Text
//               style={
//                 styles.subtitle
//               }
//             >
//               Monitor all connected
//               intraoral scanners
//             </Text>
//           </View>

//           <View
//             style={
//               styles.logo
//             }
//           >
//             <Text
//               style={
//                 styles.logoText
//               }
//             >
//               3D
//             </Text>
//           </View>
//         </View>

//         {/* =================================================
//             NETWORK SUMMARY
//             ================================================= */}

//         <View
//           style={
//             styles.summaryCard
//           }
//         >
//           <View
//             style={
//               styles.summaryBackgroundCircle
//             }
//           />

//           <View
//             style={
//               styles.summaryMain
//             }
//           >
//             <View
//               style={
//                 styles.networkIcon
//               }
//             >
//               <View
//                 style={
//                   styles.networkDot
//                 }
//               />
//             </View>

//             <View
//               style={
//                 styles.summaryText
//               }
//             >
//               <Text
//                 style={
//                   styles.summaryTitle
//                 }
//               >
//                 Scanner Network
//               </Text>

//               <Text
//                 style={
//                   styles.summarySubtitle
//                 }
//               >
//                 {activeCount} of{" "}
//                 {scanners.length}{" "}
//                 scanners active
//               </Text>
//             </View>
//           </View>

//           <View
//             style={
//               styles.summaryStats
//             }
//           >
//             <View
//               style={
//                 styles.summaryStat
//               }
//             >
//               <Text
//                 style={
//                   styles.summaryStatNumber
//                 }
//               >
//                 {scanners.length}
//               </Text>

//               <Text
//                 style={
//                   styles.summaryStatLabel
//                 }
//               >
//                 TOTAL
//               </Text>
//             </View>

//             <View
//               style={
//                 styles.statDivider
//               }
//             />

//             <View
//               style={
//                 styles.summaryStat
//               }
//             >
//               <Text
//                 style={[
//                   styles.summaryStatNumber,
//                   {
//                     color:
//                       COLORS.goldLight,
//                   },
//                 ]}
//               >
//                 {availableCount}
//               </Text>

//               <Text
//                 style={
//                   styles.summaryStatLabel
//                 }
//               >
//                 AVAILABLE
//               </Text>
//             </View>
//           </View>
//         </View>

//         {/* =================================================
//             ERROR
//             ================================================= */}

//         {error ? (
//           <Pressable
//             onPress={() =>
//               loadScanners()
//             }
//             style={({ pressed }) => [
//               styles.errorCard,
//               pressed &&
//                 styles.pressed,
//             ]}
//           >
//             <Text
//               style={
//                 styles.errorTitle
//               }
//             >
//               Scanner network unavailable
//             </Text>

//             <Text
//               style={
//                 styles.errorText
//               }
//             >
//               {error}
//             </Text>

//             <Text
//               style={
//                 styles.retryText
//               }
//             >
//               TAP TO RETRY
//             </Text>
//           </Pressable>
//         ) : null}

//         {/* =================================================
//             SECTION
//             ================================================= */}

//         {scanners.length >
//           0 && (
//           <View
//             style={
//               styles.sectionHeader
//             }
//           >
//             <View
//               style={
//                 styles.sectionIndicator
//               }
//             />

//             <View>
//               <Text
//                 style={
//                   styles.sectionTitle
//                 }
//               >
//                 ALL SCANNERS
//               </Text>

//               <Text
//                 style={
//                   styles.sectionSubtitle
//                 }
//               >
//                 Live scanner network
//               </Text>
//             </View>
//           </View>
//         )}

//         {/* =================================================
//             SCANNER CARDS
//             ================================================= */}

//         {scanners.map(
//           (
//             scanner,
//             index,
//           ) => (
//             <ScannerCard
//               key={
//                 scanner._id ||
//                 scanner.deviceId ||
//                 index
//               }
//               scanner={
//                 scanner
//               }
//               onLocation={() =>
//                 openScannerLocation(
//                   scanner,
//                 )
//               }
//             />
//           ),
//         )}

//         {/* =================================================
//             EMPTY
//             ================================================= */}

//         {scanners.length ===
//           0 &&
//           !error && (
//             <View
//               style={
//                 styles.emptyCard
//               }
//             >
//               <View
//                 style={
//                   styles.emptyIcon
//                 }
//               >
//                 <Text
//                   style={
//                     styles.emptyIconText
//                   }
//                 >
//                   3D
//                 </Text>
//               </View>

//               <Text
//                 style={
//                   styles.emptyTitle
//                 }
//               >
//                 No scanners found
//               </Text>

//               <Text
//                 style={
//                   styles.emptyText
//                 }
//               >
//                 There are currently no
//                 scanner devices registered
//                 in the network.
//               </Text>

//               <Pressable
//                 onPress={() =>
//                   loadScanners()
//                 }
//                 style={({
//                   pressed,
//                 }) => [
//                   styles.emptyRetryButton,
//                   pressed &&
//                     styles.pressed,
//                 ]}
//               >
//                 <Text
//                   style={
//                     styles.emptyRetryText
//                   }
//                 >
//                   REFRESH
//                 </Text>
//               </Pressable>
//             </View>
//           )}

//         {/* =================================================
//             FOOTER
//             ================================================= */}

//         {scanners.length >
//           0 && (
//           <View
//             style={
//               styles.footer
//             }
//           >
//             <View
//               style={
//                 styles.footerLogo
//               }
//             >
//               <Text
//                 style={
//                   styles.footerLogoText
//                 }
//               >
//                 3D
//               </Text>
//             </View>

//             <Text
//               style={
//                 styles.footerBrand
//               }
//             >
//               DIGITAL DENTAL DESIGNERS
//             </Text>

//             <Text
//               style={
//                 styles.footerTagline
//               }
//             >
//               PRECISION • TECHNOLOGY • DENTISTRY
//             </Text>
//           </View>
//         )}
//       </ScrollView>
//     </SafeAreaView>
//   );
// }

// /* =========================================================
//    SCANNER CARD
//    ========================================================= */

// function ScannerCard({
//   scanner,
//   onLocation,
// }: {
//   scanner: Scanner;
//   onLocation: () => void;
// }) {
//   const statusColor =
//     getStatusColor(
//       scanner.status,
//     );

//   const statusBackground =
//     getStatusBackground(
//       scanner.status,
//     );

//   const batteryColor =
//     getBatteryColor(
//       scanner.battery,
//     );

//   const hasLocation =
//     typeof scanner.latitude ===
//       "number" &&
//     typeof scanner.longitude ===
//       "number" &&
//     scanner.latitude !== 0 &&
//     scanner.longitude !== 0;

//   return (
//     <View
//       style={
//         styles.scannerCard
//       }
//     >
//       {/* =================================================
//           CARD TOP
//           ================================================= */}

//       <View
//         style={
//           styles.cardTop
//         }
//       >
//         <View
//           style={
//             styles.scannerIdentity
//           }
//         >
//           <View
//             style={
//               styles.scannerIcon
//             }
//           >
//             <Text
//               style={
//                 styles.scannerIconText
//               }
//             >
//               3D
//             </Text>
//           </View>

//           <View
//             style={
//               styles.identityText
//             }
//           >
//             <Text
//               style={
//                 styles.scannerLabel
//               }
//             >
//               INTRAORAL SCANNER
//             </Text>

//             <Text
//               style={
//                 styles.deviceId
//               }
//             >
//               {scanner.deviceId}
//             </Text>
//           </View>
//         </View>

//         {/* STATUS */}

//         <View
//           style={[
//             styles.statusBadge,
//             {
//               backgroundColor:
//                 statusBackground,
//             },
//           ]}
//         >
//           <View
//             style={[
//               styles.statusDot,
//               {
//                 backgroundColor:
//                   statusColor,
//               },
//             ]}
//           />

//           <Text
//             style={[
//               styles.statusText,
//               {
//                 color:
//                   statusColor,
//               },
//             ]}
//           >
//             {scanner.status.toUpperCase()}
//           </Text>
//         </View>
//       </View>

//       {/* =================================================
//           LOCATION
//           ================================================= */}

//       <View
//         style={
//           styles.locationCard
//         }
//       >
//         <View
//           style={
//             styles.locationIcon
//           }
//         >
//           <Text
//             style={
//               styles.locationIconText
//             }
//           >
//             ⌖
//           </Text>
//         </View>

//         <View
//           style={
//             styles.locationContent
//           }
//         >
//           <Text
//             style={
//               styles.locationLabel
//             }
//           >
//             CURRENT LOCATION
//           </Text>

//           <Text
//             style={
//               styles.locationTitle
//             }
//           >
//             {scanner.city ||
//               "Location unavailable"}
//           </Text>

//           {scanner.branch ? (
//             <Text
//               style={
//                 styles.branchText
//               }
//             >
//               {scanner.branch}
//             </Text>
//           ) : null}
//         </View>
//       </View>

//       {/* =================================================
//           INFORMATION ROW
//           ================================================= */}

//       <View
//         style={
//           styles.infoRow
//         }
//       >
//         {/* BATTERY */}

//         <View
//           style={
//             styles.infoBox
//           }
//         >
//           <Text
//             style={
//               styles.infoLabel
//             }
//           >
//             BATTERY
//           </Text>

//           <View
//             style={
//               styles.batteryRow
//             }
//           >
//             <View
//               style={
//                 styles.batteryOuter
//               }
//             >
//               <View
//                 style={[
//                   styles.batteryFill,
//                   {
//                     width: `${Math.min(
//                       Math.max(
//                         scanner.battery ||
//                           0,
//                         0,
//                       ),
//                       100,
//                     )}%`,
//                     backgroundColor:
//                       batteryColor,
//                   },
//                 ]}
//               />
//             </View>

//             <Text
//               style={[
//                 styles.batteryText,
//                 {
//                   color:
//                     batteryColor,
//                 },
//               ]}
//             >
//               {scanner.battery !==
//               undefined
//                 ? `${scanner.battery}%`
//                 : "--"}
//             </Text>
//           </View>
//         </View>

//         {/* SPEED */}

//         <View
//           style={
//             styles.infoBox
//           }
//         >
//           <Text
//             style={
//               styles.infoLabel
//             }
//           >
//             SPEED
//           </Text>

//           <Text
//             style={
//               styles.infoValue
//             }
//           >
//             {scanner.speed !==
//             undefined
//               ? `${scanner.speed}`
//               : "--"}
//           </Text>
//         </View>
//       </View>

//       {/* =================================================
//           OPERATOR
//           ================================================= */}

//       {(scanner.operatorName ||
//         scanner.phone) && (
//         <View
//           style={
//             styles.operatorCard
//           }
//         >
//           <View
//             style={
//               styles.operatorAvatar
//             }
//           >
//             <Text
//               style={
//                 styles.operatorAvatarText
//               }
//             >
//               {scanner.operatorName
//                 ? scanner.operatorName
//                     .slice(0, 2)
//                     .toUpperCase()
//                 : "AG"}
//             </Text>
//           </View>

//           <View
//             style={
//               styles.operatorInfo
//             }
//           >
//             <Text
//               style={
//                 styles.operatorLabel
//               }
//             >
//               SCANNER AGENT
//             </Text>

//             <Text
//               style={
//                 styles.operatorName
//               }
//             >
//               {scanner.operatorName ||
//                 "Agent assigned"}
//             </Text>

//             {scanner.phone ? (
//               <Text
//                 style={
//                   styles.operatorPhone
//                 }
//               >
//                 {scanner.phone}
//               </Text>
//             ) : null}
//           </View>
//         </View>
//       )}

//       {/* =================================================
//           MAP BUTTON
//           ================================================= */}

//       <Pressable
//         onPress={
//           hasLocation
//             ? onLocation
//             : undefined
//         }
//         disabled={
//           !hasLocation
//         }
//         style={({ pressed }) => [
//           styles.locationButton,
//           !hasLocation &&
//             styles.locationButtonDisabled,
//           pressed &&
//             styles.pressed,
//         ]}
//       >
//         <Text
//           style={[
//             styles.locationButtonIcon,
//             !hasLocation &&
//               styles.disabledText,
//           ]}
//         >
//           ⌖
//         </Text>

//         <Text
//           style={[
//             styles.locationButtonText,
//             !hasLocation &&
//               styles.disabledText,
//           ]}
//         >
//           {hasLocation
//             ? "VIEW ON MAP"
//             : "LOCATION UNAVAILABLE"}
//         </Text>

//         {hasLocation && (
//           <Text
//             style={
//               styles.locationArrow
//             }
//           >
//             →
//           </Text>
//         )}
//       </Pressable>

//       {/* =================================================
//           CARD FOOTER
//           ================================================= */}

//       <View
//         style={
//           styles.cardFooter
//         }
//       >
//         <Text
//           style={
//             styles.footerStatusLabel
//           }
//         >
//           DEVICE ID
//         </Text>

//         <Text
//           style={
//             styles.footerDeviceId
//           }
//         >
//           {scanner.deviceId}
//         </Text>
//       </View>
//     </View>
//   );
// }

// /* =========================================================
//    STYLES
//    ========================================================= */

// const styles = StyleSheet.create({
//   safeArea: {
//     flex: 1,
//     backgroundColor:
//       COLORS.background,
//   },

//   fontLoading: {
//     flex: 1,
//     backgroundColor:
//       COLORS.background,
//     alignItems: "center",
//     justifyContent: "center",
//   },

//   container: {
//     paddingBottom: 45,
//   },

//   pressed: {
//     opacity: 0.75,
//     transform: [
//       {
//         scale: 0.99,
//       },
//     ],
//   },

//   /* =======================================================
//      HEADER
//      ======================================================= */

//   header: {
//     paddingHorizontal: 20,
//     paddingTop: 22,
//     paddingBottom: 18,
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent:
//       "space-between",
//   },

//   headerText: {
//     flex: 1,
//     paddingRight: 15,
//   },

//   eyebrow: {
//     color: COLORS.purple,
//     fontSize: 7,
//     fontFamily:
//       "Poppins_700Bold",
//     letterSpacing: 1.2,
//     marginBottom: 5,
//   },

//   title: {
//     color: COLORS.text,
//     fontSize: 27,
//     lineHeight: 35,
//     fontFamily:
//       "Poppins_700Bold",
//     letterSpacing: -0.7,
//   },

//   subtitle: {
//     color: COLORS.textLight,
//     fontSize: 9,
//     lineHeight: 15,
//     fontFamily:
//       "Poppins_400Regular",
//     marginTop: 3,
//   },

//   logo: {
//     width: 51,
//     height: 51,
//     borderRadius: 17,
//     backgroundColor:
//       COLORS.purple,
//     borderWidth: 1,
//     borderColor:
//       COLORS.gold,
//     alignItems: "center",
//     justifyContent: "center",
//   },

//   logoText: {
//     color: COLORS.goldLight,
//     fontSize: 15,
//     fontFamily:
//       "Poppins_700Bold",
//     fontStyle: "italic",
//   },

//   /* =======================================================
//      SUMMARY
//      ======================================================= */

//   summaryCard: {
//     marginHorizontal: 18,
//     marginBottom: 5,
//     padding: 18,
//     borderRadius: 24,
//     backgroundColor:
//       COLORS.purpleDark,
//     overflow: "hidden",
//     position: "relative",

//     shadowColor:
//       COLORS.purple,
//     shadowOpacity: 0.18,
//     shadowRadius: 16,
//     shadowOffset: {
//       width: 0,
//       height: 8,
//     },

//     elevation: 6,
//   },

//   summaryBackgroundCircle: {
//     position: "absolute",
//     width: 130,
//     height: 130,
//     borderRadius: 65,
//     backgroundColor:
//       COLORS.purpleLight,
//     opacity: 0.18,
//     right: -45,
//     top: -55,
//   },

//   summaryMain: {
//     flexDirection: "row",
//     alignItems: "center",
//   },

//   networkIcon: {
//     width: 46,
//     height: 46,
//     borderRadius: 16,
//     backgroundColor:
//       "rgba(255,255,255,0.12)",
//     borderWidth: 1,
//     borderColor:
//       "rgba(228,199,102,0.5)",
//     alignItems: "center",
//     justifyContent: "center",
//   },

//   networkDot: {
//     width: 13,
//     height: 13,
//     borderRadius: 7,
//     backgroundColor:
//       COLORS.goldLight,
//   },

//   summaryText: {
//     marginLeft: 12,
//   },

//   summaryTitle: {
//     color: COLORS.white,
//     fontSize: 13,
//     fontFamily:
//       "Poppins_600SemiBold",
//   },

//   summarySubtitle: {
//     color: "#DED2E7",
//     fontSize: 8.5,
//     fontFamily:
//       "Poppins_400Regular",
//     marginTop: 3,
//   },

//   summaryStats: {
//     marginTop: 16,
//     paddingTop: 13,
//     borderTopWidth: 1,
//     borderTopColor:
//       "rgba(255,255,255,0.15)",
//     flexDirection: "row",
//     alignItems: "center",
//   },

//   summaryStat: {
//     flex: 1,
//     alignItems: "center",
//   },

//   summaryStatNumber: {
//     color: COLORS.goldLight,
//     fontSize: 20,
//     fontFamily:
//       "Poppins_800ExtraBold",
//   },

//   summaryStatLabel: {
//     color: "#D8CCE0",
//     fontSize: 6.5,
//     fontFamily:
//       "Poppins_700Bold",
//     letterSpacing: 0.8,
//     marginTop: 2,
//   },

//   statDivider: {
//     width: 1,
//     height: 27,
//     backgroundColor:
//       "rgba(255,255,255,0.18)",
//   },

//   /* =======================================================
//      ERROR
//      ======================================================= */

//   errorCard: {
//     marginHorizontal: 18,
//     marginTop: 15,
//     padding: 17,
//     borderRadius: 18,
//     backgroundColor:
//       COLORS.redSoft,
//     borderWidth: 1.5,
//     borderColor:
//       "#F0AFC0",
//   },

//   errorTitle: {
//     color: COLORS.red,
//     fontSize: 10,
//     fontFamily:
//       "Poppins_600SemiBold",
//   },

//   errorText: {
//     color: COLORS.textSecondary,
//     fontSize: 8,
//     fontFamily:
//       "Poppins_400Regular",
//     marginTop: 4,
//   },

//   retryText: {
//     color: COLORS.red,
//     fontSize: 7,
//     fontFamily:
//       "Poppins_700Bold",
//     letterSpacing: 0.7,
//     marginTop: 10,
//   },

//   /* =======================================================
//      SECTION
//      ======================================================= */

//   sectionHeader: {
//     marginHorizontal: 20,
//     marginTop: 27,
//     marginBottom: 12,
//     flexDirection: "row",
//     alignItems: "center",
//   },

//   sectionIndicator: {
//     width: 3,
//     height: 29,
//     borderRadius: 3,
//     backgroundColor:
//       COLORS.gold,
//     marginRight: 10,
//   },

//   sectionTitle: {
//     color: COLORS.text,
//     fontSize: 10,
//     fontFamily:
//       "Poppins_800ExtraBold",
//     letterSpacing: 1.2,
//   },

//   sectionSubtitle: {
//     color: COLORS.textLight,
//     fontSize: 8,
//     fontFamily:
//       "Poppins_400Regular",
//     marginTop: 2,
//   },

//   /* =======================================================
//      SCANNER CARD
//      ======================================================= */

//   scannerCard: {
//     marginHorizontal: 18,
//     marginBottom: 16,
//     borderRadius: 24,
//     backgroundColor:
//       COLORS.white,
//     borderWidth: 1.5,
//     borderColor:
//       COLORS.borderPurple,
//     overflow: "hidden",

//     shadowColor:
//       COLORS.purpleDark,
//     shadowOpacity: 0.1,
//     shadowRadius: 14,
//     shadowOffset: {
//       width: 0,
//       height: 6,
//     },

//     elevation: 5,
//   },

//   cardTop: {
//     padding: 17,
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent:
//       "space-between",
//   },

//   scannerIdentity: {
//     flex: 1,
//     flexDirection: "row",
//     alignItems: "center",
//   },

//   scannerIcon: {
//     width: 48,
//     height: 48,
//     borderRadius: 16,
//     backgroundColor:
//       COLORS.purpleSoft,
//     borderWidth: 1,
//     borderColor:
//       "#E5D8ED",
//     alignItems: "center",
//     justifyContent: "center",
//   },

//   scannerIconText: {
//     color: COLORS.purple,
//     fontSize: 12,
//     fontFamily:
//       "Poppins_700Bold",
//     fontStyle: "italic",
//   },

//   identityText: {
//     flex: 1,
//     marginLeft: 11,
//   },

//   scannerLabel: {
//     color: COLORS.textLight,
//     fontSize: 6.5,
//     fontFamily:
//       "Poppins_700Bold",
//     letterSpacing: 0.8,
//   },

//   deviceId: {
//     color: COLORS.text,
//     fontSize: 11,
//     fontFamily:
//       "Poppins_600SemiBold",
//     marginTop: 3,
//   },

//   /* =======================================================
//      STATUS
//      ======================================================= */

//   statusBadge: {
//     paddingHorizontal: 8,
//     paddingVertical: 7,
//     borderRadius: 9,
//     flexDirection: "row",
//     alignItems: "center",
//     marginLeft: 7,
//   },

//   statusDot: {
//     width: 5,
//     height: 5,
//     borderRadius: 3,
//     marginRight: 5,
//   },

//   statusText: {
//     fontSize: 6,
//     fontFamily:
//       "Poppins_700Bold",
//     letterSpacing: 0.4,
//   },

//   /* =======================================================
//      LOCATION
//      ======================================================= */

//   locationCard: {
//     marginHorizontal: 14,
//     padding: 13,
//     borderRadius: 17,
//     backgroundColor:
//       COLORS.purpleSoft,
//     flexDirection: "row",
//     alignItems: "center",
//   },

//   locationIcon: {
//     width: 40,
//     height: 40,
//     borderRadius: 13,
//     backgroundColor:
//       COLORS.white,
//     alignItems: "center",
//     justifyContent: "center",
//   },

//   locationIconText: {
//     color: COLORS.purple,
//     fontSize: 20,
//   },

//   locationContent: {
//     flex: 1,
//     marginLeft: 10,
//   },

//   locationLabel: {
//     color: COLORS.purple,
//     fontSize: 6,
//     fontFamily:
//       "Poppins_700Bold",
//     letterSpacing: 0.8,
//   },

//   locationTitle: {
//     color: COLORS.text,
//     fontSize: 11,
//     fontFamily:
//       "Poppins_600SemiBold",
//     marginTop: 3,
//   },

//   branchText: {
//     color: COLORS.textSecondary,
//     fontSize: 7.5,
//     fontFamily:
//       "Poppins_400Regular",
//     marginTop: 2,
//   },

//   /* =======================================================
//      INFO ROW
//      ======================================================= */

//   infoRow: {
//     marginHorizontal: 14,
//     marginTop: 11,
//     padding: 12,
//     borderRadius: 15,
//     backgroundColor:
//       COLORS.background,
//     borderWidth: 1,
//     borderColor:
//       COLORS.border,
//     flexDirection: "row",
//   },

//   infoBox: {
//     flex: 1,
//   },

//   infoLabel: {
//     color: COLORS.textLight,
//     fontSize: 5.8,
//     fontFamily:
//       "Poppins_700Bold",
//     letterSpacing: 0.6,
//   },

//   batteryRow: {
//     flexDirection: "row",
//     alignItems: "center",
//     marginTop: 5,
//   },

//   batteryOuter: {
//     width: 33,
//     height: 9,
//     borderRadius: 3,
//     borderWidth: 1,
//     borderColor:
//       COLORS.border,
//     padding: 1,
//     justifyContent: "center",
//     backgroundColor:
//       COLORS.white,
//   },

//   batteryFill: {
//     height: 5,
//     borderRadius: 2,
//   },

//   batteryText: {
//     fontSize: 8,
//     fontFamily:
//       "Poppins_600SemiBold",
//     marginLeft: 5,
//   },

//   infoValue: {
//     color: COLORS.purple,
//     fontSize: 10,
//     fontFamily:
//       "Poppins_600SemiBold",
//     marginTop: 4,
//   },

//   /* =======================================================
//      OPERATOR
//      ======================================================= */

//   operatorCard: {
//     marginHorizontal: 14,
//     marginTop: 11,
//     padding: 12,
//     borderRadius: 16,
//     backgroundColor:
//       COLORS.goldSoft,
//     flexDirection: "row",
//     alignItems: "center",
//   },

//   operatorAvatar: {
//     width: 43,
//     height: 43,
//     borderRadius: 15,
//     backgroundColor:
//       COLORS.purple,
//     borderWidth: 1,
//     borderColor:
//       COLORS.gold,
//     alignItems: "center",
//     justifyContent: "center",
//   },

//   operatorAvatarText: {
//     color: COLORS.goldLight,
//     fontSize: 9,
//     fontFamily:
//       "Poppins_700Bold",
//   },

//   operatorInfo: {
//     flex: 1,
//     marginLeft: 10,
//   },

//   operatorLabel: {
//     color: COLORS.gold,
//     fontSize: 6,
//     fontFamily:
//       "Poppins_700Bold",
//     letterSpacing: 0.7,
//   },

//   operatorName: {
//     color: COLORS.text,
//     fontSize: 10,
//     fontFamily:
//       "Poppins_600SemiBold",
//     marginTop: 2,
//   },

//   operatorPhone: {
//     color: COLORS.textSecondary,
//     fontSize: 7.5,
//     fontFamily:
//       "Poppins_400Regular",
//     marginTop: 1,
//   },

//   /* =======================================================
//      MAP BUTTON
//      ======================================================= */

//   locationButton: {
//     margin: 14,
//     height: 47,
//     borderRadius: 15,
//     backgroundColor:
//       COLORS.purple,
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "center",

//     shadowColor:
//       COLORS.purple,
//     shadowOpacity: 0.2,
//     shadowRadius: 10,
//     shadowOffset: {
//       width: 0,
//       height: 5,
//     },

//     elevation: 4,
//   },

//   locationButtonDisabled: {
//     backgroundColor:
//       COLORS.background,
//     borderWidth: 1.5,
//     borderColor:
//       COLORS.borderPurple,
//     shadowOpacity: 0,
//     elevation: 0,
//   },

//   locationButtonIcon: {
//     color: COLORS.goldLight,
//     fontSize: 16,
//     marginRight: 7,
//   },

//   locationButtonText: {
//     color: COLORS.white,
//     fontSize: 7.5,
//     fontFamily:
//       "Poppins_700Bold",
//     letterSpacing: 0.7,
//   },

//   locationArrow: {
//     color: COLORS.goldLight,
//     fontSize: 16,
//     marginLeft: 9,
//   },

//   disabledText: {
//     color: COLORS.textLight,
//   },

//   /* =======================================================
//      CARD FOOTER
//      ======================================================= */

//   cardFooter: {
//     paddingHorizontal: 17,
//     paddingBottom: 15,
//     flexDirection: "row",
//     alignItems: "center",
//   },

//   footerStatusLabel: {
//     color: COLORS.textLight,
//     fontSize: 5.8,
//     fontFamily:
//       "Poppins_700Bold",
//     letterSpacing: 0.5,
//   },

//   footerDeviceId: {
//     color: COLORS.purple,
//     fontSize: 6.5,
//     fontFamily:
//       "Poppins_600SemiBold",
//     marginLeft: 6,
//   },

//   /* =======================================================
//      EMPTY
//      ======================================================= */

//   emptyCard: {
//     marginHorizontal: 18,
//     marginTop: 25,
//     padding: 28,
//     borderRadius: 24,
//     backgroundColor:
//       COLORS.white,
//     borderWidth: 1.5,
//     borderColor:
//       COLORS.borderPurple,
//     alignItems: "center",

//     shadowColor:
//       COLORS.purpleDark,
//     shadowOpacity: 0.08,
//     shadowRadius: 14,
//     shadowOffset: {
//       width: 0,
//       height: 6,
//     },

//     elevation: 4,
//   },

//   emptyIcon: {
//     width: 68,
//     height: 68,
//     borderRadius: 23,
//     backgroundColor:
//       COLORS.purpleSoft,
//     borderWidth: 1,
//     borderColor:
//       COLORS.borderPurple,
//     alignItems: "center",
//     justifyContent: "center",
//   },

//   emptyIconText: {
//     color: COLORS.purple,
//     fontSize: 18,
//     fontFamily:
//       "Poppins_700Bold",
//     fontStyle: "italic",
//   },

//   emptyTitle: {
//     color: COLORS.text,
//     fontSize: 18,
//     fontFamily:
//       "Poppins_600SemiBold",
//     marginTop: 16,
//   },

//   emptyText: {
//     color: COLORS.textSecondary,
//     fontSize: 9,
//     lineHeight: 15,
//     fontFamily:
//       "Poppins_400Regular",
//     textAlign: "center",
//     marginTop: 7,
//     maxWidth: 280,
//   },

//   emptyRetryButton: {
//     marginTop: 18,
//     paddingHorizontal: 22,
//     paddingVertical: 12,
//     borderRadius: 14,
//     backgroundColor:
//       COLORS.purple,
//   },

//   emptyRetryText: {
//     color: COLORS.white,
//     fontSize: 9,
//     fontFamily:
//       "Poppins_700Bold",
//     letterSpacing: 0.8,
//   },

//   /* =======================================================
//      LOADING
//      ======================================================= */

//   loadingContainer: {
//     flex: 1,
//     alignItems: "center",
//     justifyContent: "center",
//   },

//   loadingLogo: {
//     width: 64,
//     height: 64,
//     borderRadius: 21,
//     backgroundColor:
//       COLORS.purple,
//     borderWidth: 1,
//     borderColor:
//       COLORS.gold,
//     alignItems: "center",
//     justifyContent: "center",
//     marginBottom: 20,
//   },

//   loadingLogoText: {
//     color: COLORS.goldLight,
//     fontSize: 20,
//     fontFamily:
//       "Poppins_700Bold",
//     fontStyle: "italic",
//   },

//   loadingText: {
//     color: COLORS.textSecondary,
//     fontSize: 9,
//     fontFamily:
//       "Poppins_400Regular",
//     marginTop: 10,
//   },

//   /* =======================================================
//      FOOTER
//      ======================================================= */

//   footer: {
//     alignItems: "center",
//     paddingTop: 25,
//   },

//   footerLogo: {
//     width: 44,
//     height: 44,
//     borderRadius: 15,
//     backgroundColor:
//       COLORS.purple,
//     borderWidth: 1,
//     borderColor:
//       COLORS.gold,
//     alignItems: "center",
//     justifyContent: "center",
//   },

//   footerLogoText: {
//     color: COLORS.goldLight,
//     fontSize: 13,
//     fontFamily:
//       "Poppins_700Bold",
//     fontStyle: "italic",
//   },

//   footerBrand: {
//     color: COLORS.text,
//     fontSize: 7,
//     fontFamily:
//       "Poppins_700Bold",
//     letterSpacing: 1.1,
//     marginTop: 8,
//   },

//   footerTagline: {
//     color: COLORS.textLight,
//     fontSize: 6,
//     fontFamily:
//       "Poppins_400Regular",
//     letterSpacing: 0.6,
//     marginTop: 4,
//   },
// });
import React, { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { Scanner, scannerApi } from "../../services/api";
import { BrandLogo } from "../../components/LabBrand";

/* =========================================================
   THEME  (Matched to Profile.tsx & Home.tsx)
   ========================================================= */

const COLORS = {
  background: "#F7F7F9",
  white: "#FFFFFF",
  purple: "#230A43",
  purpleDark: "#1B0636",
  purpleDeep: "#230A43",
  purpleSoft: "#F6F0FA",
  purpleBorder: "#E8DDF0",
  gold: "#E5B84B",
  goldSoft: "#FFFBEB",
  goldText: "#795B0A",
  goldIcon: "#9A7314",
  text: "#171717",
  secondary: "#737373",
  muted: "#A3A3A3",
  border: "#E5E7EB",
  subtleBorder: "#F1F5F9",
  green: "#159A62",
  greenSoft: "#ECFDF5",
  amber: "#B87D10",
  amberSoft: "#FFFBEB",
  red: "#D94B63",
  redSoft: "#FEF2F2",
  blue: "#2563EB",
  blueSoft: "#EFF6FF",
};

const T = {
  extraBold: { fontWeight: "800" as const },
  bold: { fontWeight: "700" as const },
  semi: { fontWeight: "600" as const },
  medium: { fontWeight: "500" as const },
  regular: { fontWeight: "400" as const },
};

/* =========================================================
   HELPERS (PRESERVED VERBATIM)
   ========================================================= */

function getStatusTone(status?: Scanner["status"]) {
  switch (status) {
    case "Available":
      return { color: COLORS.green, bg: COLORS.greenSoft };
    case "Assigned":
      return { color: COLORS.purple, bg: COLORS.purpleSoft };
    case "On The Way":
      return { color: COLORS.blue, bg: COLORS.blueSoft };
    case "Reached":
      return { color: COLORS.green, bg: COLORS.greenSoft };
    case "Offline":
      return { color: COLORS.red, bg: COLORS.redSoft };
    default:
      return { color: COLORS.secondary, bg: COLORS.subtleBorder };
  }
}

function getBatteryColor(battery?: number) {
  if (battery === undefined) return COLORS.muted;
  if (battery <= 20) return COLORS.red;
  if (battery <= 40) return COLORS.amber;
  return COLORS.green;
}

/* =========================================================
   REUSABLE COMPONENTS (Profile.tsx Style System)
   ========================================================= */

const BrandBadge = memo(function BrandBadge({ size = 40 }: { size?: number }) {
  return <BrandLogo width={Math.round(size * 1.4)} />;
});

const ScannerCard = memo(function ScannerCard({
  scanner,
  onLocation,
  isCompact,
}: {
  scanner: Scanner;
  onLocation: (scanner: Scanner) => void;
  isCompact: boolean;
}) {
  const tone = getStatusTone(scanner.status);
  const batteryColor = getBatteryColor(scanner.battery);

  const hasLocation =
    typeof scanner.latitude === "number" &&
    typeof scanner.longitude === "number" &&
    scanner.latitude !== 0 &&
    scanner.longitude !== 0;

  return (
    <View style={[styles.scannerCard, isCompact && { padding: 14 }]}>
      {/* Card Header */}
      <View style={styles.cardTop}>
        <View style={styles.rowFlex}>
          <View
            style={[styles.iconTile, { backgroundColor: COLORS.purpleSoft }]}
          >
            <Ionicons name="scan-outline" size={21} color={COLORS.purple} />
          </View>

          <View style={{ flex: 1, minWidth: 0, marginLeft: 12 }}>
            <Text style={styles.microLabel}>INTRAORAL SCANNER</Text>
            <Text style={styles.deviceId} numberOfLines={1}>
              {scanner.deviceId}
            </Text>
          </View>
        </View>

        <View style={[styles.statusBadge, { backgroundColor: tone.bg }]}>
          <View style={[styles.statusDot, { backgroundColor: tone.color }]} />
          <Text
            style={[styles.statusText, { color: tone.color }]}
            numberOfLines={1}
          >
            {scanner.status}
          </Text>
        </View>
      </View>

      {/* Current Location */}
      <View style={styles.locationTile}>
        <View style={[styles.iconTile, { backgroundColor: COLORS.white }]}>
          <Ionicons name="location-outline" size={20} color={COLORS.purple} />
        </View>
        <View style={{ flex: 1, minWidth: 0, marginLeft: 12 }}>
          <Text style={styles.microPurple}>CURRENT LOCATION</Text>
          <Text style={styles.locationTitle} numberOfLines={1}>
            {scanner.city || "Location unavailable"}
          </Text>
          {!!scanner.branch && (
            <Text style={styles.branchText} numberOfLines={1}>
              {scanner.branch}
            </Text>
          )}
        </View>
      </View>

      {/* Telemetry: Battery & Speed */}
      <View style={styles.infoRow}>
        <View style={styles.infoBox}>
          <Text style={styles.microLabel}>BATTERY</Text>
          <View style={styles.batteryRow}>
            <View style={styles.batteryOuter}>
              <View
                style={[
                  styles.batteryFill,
                  {
                    width: `${Math.min(
                      Math.max(scanner.battery || 0, 0),
                      100,
                    )}%`,
                    backgroundColor: batteryColor,
                  },
                ]}
              />
            </View>
            <Text style={[styles.batteryText, { color: batteryColor }]}>
              {scanner.battery !== undefined ? `${scanner.battery}%` : "--"}
            </Text>
          </View>
        </View>

        <View style={styles.verticalDivider} />

        <View style={styles.infoBox}>
          <Text style={styles.microLabel}>SPEED</Text>
          <Text style={styles.speedValue}>
            {scanner.speed !== undefined ? `${scanner.speed} km/h` : "--"}
          </Text>
        </View>
      </View>

      {/* Operator Info */}
      {(scanner.operatorName || scanner.phone) && (
        <View style={styles.operatorTile}>
          <View style={styles.operatorAvatar}>
            <Text style={styles.operatorAvatarText}>
              {scanner.operatorName
                ? scanner.operatorName.slice(0, 2).toUpperCase()
                : "AG"}
            </Text>
          </View>

          <View style={{ flex: 1, minWidth: 0, marginLeft: 12 }}>
            <Text style={styles.operatorEyebrow}>SCANNER AGENT</Text>
            <Text style={styles.operatorName} numberOfLines={1}>
              {scanner.operatorName || "Agent assigned"}
            </Text>
            {!!scanner.phone && (
              <Text style={styles.operatorPhone} numberOfLines={1}>
                {scanner.phone}
              </Text>
            )}
          </View>
        </View>
      )}

      {/* Map CTA */}
      <Pressable
        onPress={hasLocation ? () => onLocation(scanner) : undefined}
        disabled={!hasLocation}
        style={({ pressed }) => [
          styles.locationButton,
          !hasLocation && styles.locationButtonDisabled,
          pressed && hasLocation && styles.pressed,
        ]}
      >
        <Ionicons
          name="map-outline"
          size={17}
          color={hasLocation ? COLORS.gold : COLORS.muted}
        />
        <Text
          style={[
            styles.locationButtonText,
            !hasLocation && { color: COLORS.muted },
          ]}
        >
          {hasLocation ? "View on map" : "Location unavailable"}
        </Text>
        {hasLocation && (
          <Ionicons name="arrow-forward" size={16} color={COLORS.white} />
        )}
      </Pressable>
    </View>
  );
});

/* =========================================================
   MAIN SCREEN
   ========================================================= */

export default function ScannersScreen() {
  const { width } = useWindowDimensions();
  const isCompact = width < 360;
  const padX = isCompact ? 14 : 16;

  const [scanners, setScanners] = useState<Scanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadScanners = useCallback(async () => {
    try {
      const data = await scannerApi.getScanners();
      setError("");
      setScanners(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Scanner loading error:", err);
      setError("Unable to load scanners. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadScanners);
  }, [loadScanners]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadScanners();
    } finally {
      setRefreshing(false);
    }
  };

  const openScannerLocation = useCallback(async (scanner: Scanner) => {
    if (
      scanner.latitude === undefined ||
      scanner.longitude === undefined ||
      scanner.latitude === 0 ||
      scanner.longitude === 0
    ) {
      return;
    }

    const url = `https://www.google.com/maps/search/?api=1&query=${scanner.latitude},${scanner.longitude}`;
    try {
      await Linking.openURL(url);
    } catch (err) {
      console.error("Map error:", err);
    }
  }, []);

  const availableCount = useMemo(
    () => scanners.filter((s) => s.status === "Available").length,
    [scanners],
  );

  const activeCount = useMemo(
    () => scanners.filter((s) => s.status !== "Offline").length,
    [scanners],
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />
        <View style={styles.centerState}>
          <BrandBadge size={52} />
          <ActivityIndicator
            size="small"
            color={COLORS.purple}
            style={{ marginTop: 14 }}
          />
          <Text style={styles.loadingText}>Loading scanner network...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />

      {/* Top Header */}
      <View style={[styles.topHeader, { paddingHorizontal: padX + 4 }]}>
        <View style={styles.topHeaderInner}>
          <View style={styles.topLeft}>
            <BrandBadge size={isCompact ? 38 : 42} />
            <View style={{ flex: 1, minWidth: 0, marginLeft: 10 }}>
              <Text
                style={[styles.screenTitle, isCompact && { fontSize: 20 }]}
                numberOfLines={1}
              >
                Scanner Network
              </Text>
              <Text style={styles.screenSubtitle} numberOfLines={1}>
                Monitor connected intraoral units
              </Text>
            </View>
          </View>

          <View style={styles.statusChip}>
            <View style={styles.greenDot} />
            <Text style={styles.statusChipText} numberOfLines={1}>
              {activeCount} active
            </Text>
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.purple}
            colors={[COLORS.purple]}
          />
        }
        contentContainerStyle={{
          paddingHorizontal: padX,
          paddingBottom: 100,
        }}
      >
        <View style={styles.pageContainer}>
          {/* Single Dark Purple Summary Hero Card */}
          <View style={[styles.summaryHero, isCompact && { padding: 16 }]}>
            <View style={styles.summaryTop}>
              <View style={styles.hubBadge}>
                <Ionicons
                  name="git-network-outline"
                  size={20}
                  color={COLORS.gold}
                />
              </View>
              <View style={{ flex: 1, minWidth: 0, marginLeft: 12 }}>
                <Text style={styles.summaryTitle} numberOfLines={1}>
                  Live Scanner Fleet
                </Text>
                <Text style={styles.summarySub} numberOfLines={1}>
                  {activeCount} of {scanners.length} units online now
                </Text>
              </View>
            </View>

            <View style={styles.summaryStats}>
              <View style={styles.summaryStat}>
                <Text style={styles.summaryStatNumber}>
                  {scanners.length}
                </Text>
                <Text style={styles.summaryStatLabel}>TOTAL UNITS</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.summaryStat}>
                <Text
                  style={[styles.summaryStatNumber, { color: COLORS.gold }]}
                >
                  {availableCount}
                </Text>
                <Text style={styles.summaryStatLabel}>AVAILABLE NOW</Text>
              </View>
            </View>
          </View>

          {/* Error Banner */}
          {!!error && (
            <Pressable
              onPress={() => loadScanners()}
              style={({ pressed }) => [
                styles.errorCard,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name="alert-circle-outline"
                size={21}
                color={COLORS.red}
              />
              <View style={{ flex: 1, minWidth: 0, marginLeft: 10 }}>
                <Text style={styles.errorTitle}>
                  Scanner network unavailable
                </Text>
                <Text style={styles.errorText}>{error}</Text>
              </View>
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          )}

          {/* Section Heading */}
          {scanners.length > 0 && (
            <View style={styles.sectionHeadingRow}>
              <Text style={styles.sectionHeading}>All scanners</Text>
              <Text style={styles.sectionMeta}>{scanners.length} units</Text>
            </View>
          )}

          {/* Scanner List */}
          {scanners.map((scanner, index) => (
            <ScannerCard
              key={scanner._id || scanner.deviceId || index}
              scanner={scanner}
              onLocation={openScannerLocation}
              isCompact={isCompact}
            />
          ))}

          {/* Empty State */}
          {scanners.length === 0 && !error && (
            <View style={styles.emptyCard}>
              <View
                style={[styles.iconTile, { backgroundColor: COLORS.purpleSoft }]}
              >
                <Ionicons name="scan-outline" size={24} color={COLORS.purple} />
              </View>
              <Text style={styles.emptyTitle}>No scanners found</Text>
              <Text style={styles.emptyText}>
                There are currently no scanner devices registered in the
                network.
              </Text>
              <Pressable
                onPress={() => loadScanners()}
                style={({ pressed }) => [
                  styles.emptyRetryButton,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons name="refresh" size={16} color={COLORS.white} />
                <Text style={styles.emptyRetryText}>Refresh</Text>
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/* =========================================================
   STYLES  (Matched to Profile.tsx & Home.tsx)
   ========================================================= */

const cardShadow = {
  shadowColor: "#0F172A",
  shadowOpacity: 0.05,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 2,
} as const;

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  pageContainer: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingTop: 10,
    gap: 14,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  loadingText: {
    color: COLORS.secondary,
    fontSize: 13,
    marginTop: 10,
    ...T.medium,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  rowFlex: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    minWidth: 0,
  },

  /* Top Header */
  topHeader: {
    paddingTop: 8,
    paddingBottom: 10,
    backgroundColor: COLORS.background,
  },
  topHeaderInner: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  topLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    minWidth: 0,
  },
  screenTitle: {
    color: COLORS.text,
    fontSize: 22,
    lineHeight: 27,
    letterSpacing: -0.4,
    ...T.extraBold,
  },
  screenSubtitle: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 1,
    ...T.regular,
  },
  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    flexShrink: 0,
    ...cardShadow,
  },
  greenDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.green,
    marginRight: 6,
  },
  statusChipText: {
    color: COLORS.green,
    fontSize: 12,
    ...T.semi,
  },

  /* Single Dark Purple Summary Hero Card */
  summaryHero: {
    backgroundColor: COLORS.purpleDark,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(245, 185, 63, 0.28)",
    ...cardShadow,
  },
  summaryTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  hubBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.purpleDeep,
    borderWidth: 1,
    borderColor: "rgba(245, 185, 63, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  summaryTitle: {
    color: COLORS.white,
    fontSize: 17,
    ...T.extraBold,
  },
  summarySub: {
    color: "#D2BDE0",
    fontSize: 12.5,
    marginTop: 2,
    ...T.regular,
  },
  summaryStats: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.14)",
    flexDirection: "row",
    alignItems: "center",
  },
  summaryStat: {
    flex: 1,
    alignItems: "center",
  },
  summaryStatNumber: {
    color: COLORS.white,
    fontSize: 22,
    ...T.extraBold,
  },
  summaryStatLabel: {
    color: "#D2BDE0",
    fontSize: 10.5,
    letterSpacing: 0.6,
    marginTop: 2,
    ...T.bold,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
  },

  /* Error Banner */
  errorCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: "#FECDD3",
    borderRadius: 20,
    padding: 14,
  },
  errorTitle: {
    color: COLORS.red,
    fontSize: 13.5,
    ...T.bold,
  },
  errorText: {
    color: COLORS.secondary,
    fontSize: 12,
    marginTop: 1,
    ...T.regular,
  },
  retryText: {
    color: COLORS.red,
    fontSize: 12.5,
    marginLeft: 8,
    ...T.bold,
  },

  /* Section Header */
  sectionHeadingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 2,
    marginTop: 2,
  },
  sectionHeading: {
    color: COLORS.muted,
    fontSize: 12,
    letterSpacing: 0.7,
    textTransform: "uppercase",
    ...T.bold,
  },
  sectionMeta: {
    color: COLORS.secondary,
    fontSize: 12,
    ...T.medium,
  },

  /* Scanner Card */
  scannerCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 24,
    padding: 16,
    gap: 12,
    ...cardShadow,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  microLabel: {
    color: COLORS.muted,
    fontSize: 10.5,
    letterSpacing: 0.6,
    ...T.bold,
  },
  deviceId: {
    color: COLORS.text,
    fontSize: 15,
    marginTop: 1,
    ...T.extraBold,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    flexShrink: 0,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusText: {
    fontSize: 11.5,
    ...T.bold,
  },

  /* Location Tile */
  locationTile: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.purpleSoft,
    borderWidth: 1,
    borderColor: COLORS.purpleBorder,
    borderRadius: 16,
    padding: 12,
  },
  microPurple: {
    color: COLORS.purple,
    fontSize: 10.5,
    letterSpacing: 0.6,
    ...T.bold,
  },
  locationTitle: {
    color: COLORS.text,
    fontSize: 14,
    marginTop: 1,
    ...T.bold,
  },
  branchText: {
    color: COLORS.secondary,
    fontSize: 12,
    marginTop: 1,
    ...T.regular,
  },

  /* Telemetry */
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder,
    borderRadius: 16,
    padding: 12,
  },
  infoBox: {
    flex: 1,
    minWidth: 0,
  },
  verticalDivider: {
    width: 1,
    height: 28,
    backgroundColor: COLORS.border,
    marginHorizontal: 12,
  },
  batteryRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
  },
  batteryOuter: {
    width: 36,
    height: 11,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: 1.5,
    justifyContent: "center",
  },
  batteryFill: {
    height: 6,
    borderRadius: 2,
  },
  batteryText: {
    fontSize: 12.5,
    marginLeft: 7,
    ...T.bold,
  },
  speedValue: {
    color: COLORS.purple,
    fontSize: 13.5,
    marginTop: 3,
    ...T.bold,
  },

  /* Operator */
  operatorTile: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderRadius: 16,
    padding: 12,
  },
  operatorAvatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.purpleDark,
    borderWidth: 1,
    borderColor: COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  operatorAvatarText: {
    color: COLORS.gold,
    fontSize: 13,
    ...T.extraBold,
  },
  operatorEyebrow: {
    color: COLORS.goldText,
    fontSize: 10.5,
    letterSpacing: 0.5,
    ...T.bold,
  },
  operatorName: {
    color: COLORS.text,
    fontSize: 13.5,
    marginTop: 1,
    ...T.semi,
  },
  operatorPhone: {
    color: COLORS.secondary,
    fontSize: 12,
    ...T.regular,
  },

  /* Map Button */
  locationButton: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: COLORS.purple,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  locationButtonDisabled: {
    backgroundColor: COLORS.subtleBorder,
  },
  locationButtonText: {
    flex: 1,
    color: COLORS.white,
    fontSize: 13.5,
    marginLeft: 10,
    ...T.bold,
  },

  /* Empty State */
  emptyCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    marginTop: 4,
    ...cardShadow,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 16,
    marginTop: 14,
    ...T.extraBold,
  },
  emptyText: {
    color: COLORS.secondary,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 6,
    ...T.regular,
  },
  emptyRetryButton: {
    marginTop: 18,
    minHeight: 46,
    paddingHorizontal: 20,
    borderRadius: 14,
    backgroundColor: COLORS.purple,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  emptyRetryText: {
    color: COLORS.white,
    fontSize: 13.5,
    ...T.bold,
  },
});