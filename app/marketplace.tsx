import { useMemo, useState } from 'react';
import { Link } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

const GREEN = '#075B3B', DARK = '#12372B', ORANGE = '#F58A24';
type Product = { id:number; name:string; category:string; vendor:string; price:number; oldPrice?:number; rating:string; reviews:number; icon:string; tint:string; description:string };
const products:Product[] = [
  {id:1,name:'Cordless Drill Set',category:'Tools',vendor:'ToolBox NG',price:42500,oldPrice:52000,rating:'4.8',reviews:86,icon:'tools',tint:'#EAF1FF',description:'A practical cordless drill kit for home repairs, furniture assembly and everyday DIY jobs.'},
  {id:2,name:'LED Ceiling Light',category:'Home',vendor:'HomeFix Supplies',price:18500,oldPrice:22000,rating:'4.7',reviews:54,icon:'lightbulb-on-outline',tint:'#FFF3D9',description:'Modern energy-saving ceiling light for living rooms, bedrooms and offices.'},
  {id:3,name:'Wireless Headphones',category:'Electronics',vendor:'Rivers Tech Hub',price:28500,rating:'4.6',reviews:112,icon:'headphones',tint:'#F0E9FF',description:'Comfortable wireless headphones for calls, music and everyday listening.'},
  {id:4,name:'Kitchen Blender',category:'Home',vendor:'Urban Essentials',price:39500,oldPrice:45000,rating:'4.8',reviews:39,icon:'blender-outline',tint:'#E6F6EE',description:'A compact kitchen blender for smoothies, sauces and food preparation.'},
  {id:5,name:'Power Extension',category:'Electronics',vendor:'Rivers Tech Hub',price:9500,rating:'4.5',reviews:73,icon:'power-plug-outline',tint:'#E7F4FA',description:'Multi-outlet extension for powering everyday household devices.'},
  {id:6,name:'Adjustable Spanner Set',category:'Tools',vendor:'ToolBox NG',price:12500,oldPrice:15000,rating:'4.7',reviews:28,icon:'wrench-outline',tint:'#FCECE6',description:'A handy adjustable spanner set for plumbing and general maintenance.'},
  {id:7,name:'Bathroom Tap Mixer',category:'Home',vendor:'HomeFix Supplies',price:22000,rating:'4.6',reviews:31,icon:'water-pump',tint:'#E4F4F6',description:'A clean, modern mixer tap for bathroom and utility installations.'},
  {id:8,name:'Everyday Backpack',category:'Fashion',vendor:'Urban Essentials',price:16500,oldPrice:19500,rating:'4.5',reviews:64,icon:'bag-personal-outline',tint:'#F3EDF0',description:'A durable everyday backpack for commuting, work and school.'},
];
const money=(n:number)=>'₦'+n.toLocaleString('en-NG');
const categories=['All','Electronics','Home','Tools','Fashion'];
const vendors=['All stores','Rivers Tech Hub','HomeFix Supplies','ToolBox NG','Urban Essentials'];

function ProductCard({item,onOpen,onAdd}:{item:Product;onOpen:()=>void;onAdd:()=>void}) {
  return <View style={s.productCard}>
    <Pressable onPress={onOpen}>
      <View style={[s.productArt,{backgroundColor:item.tint}]}>
        <MaterialCommunityIcons name={item.icon as any} size={54} color={GREEN}/>
        {item.oldPrice ? <Text style={s.dealTag}>DEAL</Text> : null}
      </View>
      <Text style={s.vendorName}>{item.vendor}</Text>
      <Text numberOfLines={2} style={s.productName}>{item.name}</Text>
      <Text style={s.rating}>★ {item.rating} <Text style={s.reviewCount}>({item.reviews})</Text></Text>
      <Text style={s.price}>{money(item.price)}</Text>
      {item.oldPrice ? <Text style={s.oldPrice}>{money(item.oldPrice)}</Text> : <Text style={s.delivery}>Delivery options at checkout</Text>}
    </Pressable>
    <Pressable style={s.addButton} onPress={onAdd}><Feather name="plus" size={14} color="#fff"/><Text style={s.addText}>Add to cart</Text></Pressable>
  </View>;
}

export default function MarketplaceScreen() {
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState('All');
  const [vendor,setVendor]=useState('All stores');
  const [cart,setCart]=useState(0);
  const [selected,setSelected]=useState<Product|null>(null);
  const visible=useMemo(()=>products.filter(p=>
    (category==='All'||p.category===category) &&
    (vendor==='All stores'||p.vendor===vendor) &&
    (query.trim()===''||[p.name,p.vendor,p.category].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  ),[category,vendor,query]);

  return <View style={s.page}>
    <View style={s.topbar}>
      <Link href="/home" style={s.back}><Feather name="arrow-left" size={18} color={GREEN}/> Home</Link>
      <View style={s.brand}><MaterialCommunityIcons name="shopping-outline" size={21} color="#fff"/><Text style={s.brandText}>Go Handy <Text style={{color:ORANGE}}>Market</Text></Text></View>
      <View style={s.cart}><Feather name="shopping-cart" size={18} color={DARK}/><Text style={s.cartCount}>{cart}</Text></View>
    </View>
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <View style={s.headingRow}><View style={{flex:1}}><Text style={s.kicker}>SHOP FROM LOCAL SELLERS</Text><Text style={s.heading}>Find it. Shop it. Sorted.</Text><Text style={s.subheading}>Discover products from independent stores across Nigeria.</Text></View></View>
      <View style={s.search}><Feather name="search" size={18} color="#819088"/><TextInput value={query} onChangeText={setQuery} placeholder="Search products, brands or stores" placeholderTextColor="#9AA69F" style={s.searchInput}/><Feather name="sliders" size={17} color={GREEN}/></View>
      <View style={s.banner}><View style={{flex:1}}><Text style={s.bannerTag}>GO HANDY MARKETPLACE</Text><Text style={s.bannerTitle}>Great finds from stores you can trust.</Text><Text style={s.bannerCopy}>Compare products, discover vendors and shop in one place.</Text></View><MaterialCommunityIcons name="storefront-outline" size={58} color="#F9B75D"/></View>
      <Text style={s.sectionTitle}>Shop by category</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        {categories.map(c=><Pressable key={c} onPress={()=>setCategory(c)} style={[s.chip,category===c&&s.chipActive]}><Text style={[s.chipText,category===c&&s.chipTextActive]}>{c}</Text></Pressable>)}
      </ScrollView>
      <View style={s.sectionHead}><Text style={s.sectionTitle}>Browse stores</Text><Text style={s.muted}>Select a vendor</Text></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        {vendors.map(v=><Pressable key={v} onPress={()=>setVendor(v)} style={[s.storeChip,vendor===v&&s.storeChipActive]}><Feather name="shopping-bag" size={13} color={vendor===v?'#fff':GREEN}/><Text style={[s.storeText,vendor===v&&{color:'#fff'}]}>{v}</Text></Pressable>)}
      </ScrollView>
      <View style={s.sectionHead}><Text style={s.sectionTitle}>{vendor==='All stores'?'Popular products':vendor}</Text><Text style={s.muted}>{visible.length} items</Text></View>
      <View style={s.grid}>
        {visible.map(item=><View key={item.id} style={s.gridItem}><ProductCard item={item} onOpen={()=>setSelected(item)} onAdd={()=>setCart(n=>n+1)}/></View>)}
      </View>
      {visible.length===0 && <View style={s.empty}><Feather name="search" size={25} color="#8A9991"/><Text style={s.emptyTitle}>No products found</Text><Text style={s.muted}>Try another search or choose a different store.</Text></View>}
      <View style={s.notice}><Feather name="info" size={16} color={GREEN}/><Text style={s.noticeText}>Marketplace preview: products, prices and vendors shown here are sample listings. Live vendor inventory, checkout and delivery tracking still need to be connected.</Text></View>
      <Link href="/customer" style={s.servicesLink}>Looking for a professional instead? Explore services →</Link>
    </ScrollView>
    <Modal visible={!!selected} transparent animationType="slide" onRequestClose={()=>setSelected(null)}>
      <View style={s.modalShade}><View style={s.modalCard}>
        <Pressable style={s.close} onPress={()=>setSelected(null)}><Feather name="x" size={21} color={DARK}/></Pressable>
        {selected && <>
          <View style={[s.modalArt,{backgroundColor:selected.tint}]}><MaterialCommunityIcons name={selected.icon as any} size={78} color={GREEN}/></View>
          <Text style={s.modalVendor}>{selected.vendor}</Text><Text style={s.modalTitle}>{selected.name}</Text>
          <Text style={s.rating}>★ {selected.rating} · {selected.reviews} reviews</Text>
          <Text style={s.modalPrice}>{money(selected.price)}</Text><Text style={s.modalCopy}>{selected.description}</Text>
          <View style={s.deliveryRow}><Feather name="truck" size={17} color={GREEN}/><Text style={s.deliveryText}>Delivery options shown at checkout</Text></View>
          <Pressable style={s.modalAdd} onPress={()=>{setCart(n=>n+1);setSelected(null);}}><Feather name="shopping-cart" size={16} color="#fff"/><Text style={s.modalAddText}>Add to cart</Text></Pressable>
        </>}
      </View></View>
    </Modal>
  </View>;
}
const s=StyleSheet.create({
 page:{flex:1,backgroundColor:'#F7FAF8'},topbar:{height:62,backgroundColor:'#fff',paddingHorizontal:17,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderColor:'#E8EEE9'},back:{flexDirection:'row',alignItems:'center',gap:5,color:GREEN,fontSize:11,fontWeight:'800'},brand:{flexDirection:'row',alignItems:'center',gap:6,backgroundColor:GREEN,paddingHorizontal:12,paddingVertical:8,borderRadius:12},brandText:{fontSize:13,fontWeight:'900',color:'#fff'},cart:{flexDirection:'row',alignItems:'center',gap:5,backgroundColor:'#FFF2DF',padding:9,borderRadius:11},cartCount:{fontSize:12,fontWeight:'900',color:DARK},content:{padding:17,paddingBottom:35,maxWidth:1100,width:'100%',alignSelf:'center'},headingRow:{flexDirection:'row',alignItems:'center',marginBottom:15},kicker:{fontSize:9,fontWeight:'900',letterSpacing:1.2,color:GREEN},heading:{fontSize:25,fontWeight:'900',color:DARK,marginTop:6},subheading:{fontSize:11,color:'#75847D',marginTop:5,lineHeight:17},search:{height:49,backgroundColor:'#fff',borderRadius:13,borderWidth:1,borderColor:'#E7EEE9',paddingHorizontal:13,flexDirection:'row',alignItems:'center',gap:9,marginBottom:15},searchInput:{flex:1,fontSize:12,color:DARK},banner:{backgroundColor:GREEN,borderRadius:18,padding:17,flexDirection:'row',alignItems:'center',marginBottom:21},bannerTag:{fontSize:8,fontWeight:'900',letterSpacing:1,color:'#CDE8D7'},bannerTitle:{fontSize:20,lineHeight:24,fontWeight:'900',color:'#fff',marginTop:7,maxWidth:430},bannerCopy:{fontSize:10,lineHeight:15,color:'#DCEDE3',marginTop:5,maxWidth:430},sectionTitle:{fontSize:15,fontWeight:'900',color:DARK},chips:{gap:8,paddingVertical:12},chip:{paddingHorizontal:15,paddingVertical:9,borderRadius:20,backgroundColor:'#fff',borderWidth:1,borderColor:'#E5ECE7'},chipActive:{backgroundColor:GREEN,borderColor:GREEN},chipText:{fontSize:10,fontWeight:'800',color:'#65756C'},chipTextActive:{color:'#fff'},sectionHead:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:9},muted:{fontSize:9,color:'#829188'},storeChip:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:11,paddingVertical:9,borderRadius:18,backgroundColor:'#fff',borderWidth:1,borderColor:'#E5ECE7'},storeChipActive:{backgroundColor:GREEN,borderColor:GREEN},storeText:{fontSize:9,fontWeight:'800',color:DARK},grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:11,marginTop:6},gridItem:{width:'49%'},productCard:{backgroundColor:'#fff',borderRadius:15,padding:9,borderWidth:1,borderColor:'#E8EEE9'},productArt:{height:126,borderRadius:11,alignItems:'center',justifyContent:'center',marginBottom:9,position:'relative'},dealTag:{position:'absolute',top:8,left:8,backgroundColor:ORANGE,color:DARK,fontSize:8,fontWeight:'900',paddingHorizontal:7,paddingVertical:4,borderRadius:5},vendorName:{fontSize:8,fontWeight:'900',color:GREEN,marginBottom:4},productName:{fontSize:11,fontWeight:'800',color:DARK,minHeight:29},rating:{fontSize:9,fontWeight:'800',color:'#D68B19',marginTop:5},reviewCount:{color:'#829188',fontWeight:'500'},price:{fontSize:14,fontWeight:'900',color:DARK,marginTop:5},oldPrice:{fontSize:9,color:'#89958E',textDecorationLine:'line-through',marginTop:2},delivery:{fontSize:8,color:'#89958E',marginTop:5,minHeight:13},addButton:{height:34,backgroundColor:GREEN,borderRadius:9,marginTop:10,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5},addText:{fontSize:9,fontWeight:'900',color:'#fff'},empty:{alignItems:'center',padding:35,gap:8},emptyTitle:{fontSize:14,fontWeight:'900',color:DARK},notice:{marginTop:22,padding:12,backgroundColor:'#EAF3ED',borderRadius:12,flexDirection:'row',gap:9},noticeText:{flex:1,fontSize:9,lineHeight:15,color:'#52635A'},servicesLink:{fontSize:10,fontWeight:'900',color:GREEN,textAlign:'center',marginTop:18},modalShade:{flex:1,backgroundColor:'#0008',justifyContent:'flex-end'},modalCard:{backgroundColor:'#fff',borderTopLeftRadius:22,borderTopRightRadius:22,padding:20,paddingBottom:30},close:{alignSelf:'flex-end',padding:5},modalArt:{height:155,borderRadius:15,alignItems:'center',justifyContent:'center',marginBottom:13},modalVendor:{fontSize:10,fontWeight:'900',color:GREEN},modalTitle:{fontSize:21,fontWeight:'900',color:DARK,marginTop:4},modalPrice:{fontSize:20,fontWeight:'900',color:DARK,marginTop:8},modalCopy:{fontSize:11,lineHeight:17,color:'#75847D',marginTop:9},deliveryRow:{flexDirection:'row',alignItems:'center',gap:8,marginTop:15},deliveryText:{fontSize:10,color:'#52635A'},modalAdd:{height:48,backgroundColor:ORANGE,borderRadius:12,marginTop:18,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},modalAddText:{fontSize:12,fontWeight:'900',color:DARK}
});