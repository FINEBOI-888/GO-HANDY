import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

type Props = {
  imageKey?: string | null;
  style?: StyleProp<ViewStyle>;
};

export default function MarketplaceIllustration({ imageKey = 'product-handtools', style }: Props) {
  const key = String(imageKey || 'product-handtools').toLowerCase();
  const isPerson = key.startsWith('provider-');
  const isElectrician = key.includes('electrician');
  const isPlumber = key.includes('plumber') || key.includes('plumbing');
  const isCarpenter = key.includes('carpenter');
  const isDrill = key.includes('drill');
  const isTools = key.includes('handtools') || key.includes('tools');
  const accent = isElectrician ? '#F2A43A' : isPlumber ? '#2E8DBB' : isCarpenter ? '#A86B43' : '#F58A24';

  return (
    <View style={[{ backgroundColor: '#EAF3ED', overflow: 'hidden' }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 240 180">
        <Circle cx="194" cy="36" r="54" fill="#FFFFFF" opacity=".55" />
        <Circle cx="30" cy="160" r="56" fill="#D8E9DD" opacity=".75" />
        {isPerson ? (
          <>
            <Rect x="48" y="112" width="144" height="68" rx="28" fill={accent} opacity=".95" />
            <Path d="M86 74 C86 42 108 28 128 28 C151 28 168 47 168 76 L162 113 L91 113 Z" fill="#263B34" />
            <Circle cx="126" cy="76" r="34" fill="#B97955" />
            <Path d="M92 70 C94 37 116 24 140 34 C154 39 164 53 162 73 C146 60 121 53 98 68 Z" fill="#263B34" />
            <Path d="M105 81 Q113 86 120 81 M137 81 Q145 86 152 81" stroke="#53372D" strokeWidth="3" fill="none" strokeLinecap="round" />
            <Path d="M118 99 Q128 106 139 98" stroke="#714534" strokeWidth="3" fill="none" strokeLinecap="round" />
            <Rect x="111" y="119" width="30" height="48" rx="8" fill="#FFFFFF" opacity=".9" />
            {isElectrician ? <Path d="M129 126 L119 143 H130 L123 159 L145 137 H133 L140 126 Z" fill={accent} /> : null}
            {isPlumber ? <><Circle cx="174" cy="128" r="14" fill="#FFFFFF" /><Path d="M174 116 V140 M162 128 H186" stroke={accent} strokeWidth="6" strokeLinecap="round" /></> : null}
            {isCarpenter ? <><Path d="M174 116 L190 132 L181 141 L165 125 Z" fill="#FFFFFF" /><Path d="M182 137 L194 149" stroke={accent} strokeWidth="7" strokeLinecap="round" /></> : null}
          </>
        ) : isDrill ? (
          <>
            <Rect x="28" y="119" width="184" height="39" rx="11" fill="#D5E4D9" />
            <Rect x="54" y="51" width="112" height="66" rx="13" fill="#174D3A" />
            <Rect x="73" y="38" width="68" height="25" rx="7" fill="#F58A24" />
            <Rect x="91" y="104" width="30" height="49" rx="8" fill="#F58A24" />
            <Rect x="145" y="71" width="49" height="15" rx="5" fill="#62766C" />
            <Path d="M194 78 H218" stroke="#53665D" strokeWidth="5" strokeLinecap="round" />
            <Circle cx="78" cy="82" r="9" fill="#FFFFFF" opacity=".85" />
            <Path d="M165 54 L181 38" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" opacity=".8" />
          </>
        ) : isPlumber ? (
          <>
            <Rect x="34" y="119" width="174" height="37" rx="10" fill="#D5E4D9" />
            <Path d="M61 49 V85 Q61 101 77 101 H116 Q132 101 132 85 V70" stroke="#2E8DBB" strokeWidth="18" fill="none" strokeLinecap="round" />
            <Path d="M132 70 V50 H164" stroke="#2E8DBB" strokeWidth="18" fill="none" strokeLinecap="round" />
            <Circle cx="164" cy="50" r="14" fill="#FFFFFF" stroke="#2E8DBB" strokeWidth="8" />
            <Path d="M164 36 V64 M150 50 H178" stroke="#2E8DBB" strokeWidth="4" />
            <Path d="M82 118 L102 98 L114 110 L94 130 Z" fill="#F58A24" />
          </>
        ) : isTools ? (
          <>
            <Rect x="31" y="119" width="178" height="38" rx="10" fill="#D5E4D9" />
            <Path d="M57 59 L76 40 L91 55 L72 74 Z" fill="#F58A24" />
            <Path d="M73 70 L111 108" stroke="#8B5B35" strokeWidth="13" strokeLinecap="round" />
            <Path d="M124 44 L157 44 L157 58 L146 58 L146 111 L135 111 L135 58 L124 58 Z" fill="#2E8DBB" />
            <Path d="M170 56 L193 79 L181 91 L158 68 Z" fill="#174D3A" />
            <Path d="M176 85 L148 113" stroke="#8B5B35" strokeWidth="10" strokeLinecap="round" />
          </>
        ) : (
          <>
            <Rect x="30" y="119" width="180" height="38" rx="10" fill="#D5E4D9" />
            <Rect x="51" y="53" width="137" height="65" rx="10" fill="#174D3A" />
            <Path d="M75 53 V39 H163 V53" stroke="#F58A24" strokeWidth="8" fill="none" strokeLinecap="round" />
            <Rect x="66" y="68" width="106" height="10" rx="5" fill="#FFFFFF" opacity=".9" />
            <Rect x="66" y="87" width="73" height="8" rx="4" fill="#9CC7AA" />
            <Circle cx="169" cy="102" r="7" fill="#F58A24" />
          </>
        )}
        <Path d="M18 22 L25 22 M21.5 18.5 V25.5" stroke="#F58A24" strokeWidth="3" strokeLinecap="round" />
        <Circle cx="213" cy="142" r="5" fill={accent} />
      </Svg>
    </View>
  );
}
