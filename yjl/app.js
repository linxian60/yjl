// 全局变量
let map;
let mapConfig = null;
let currentLayer = 'qgis-cloud-default'; // 默认使用 QGIS Cloud
let isPanelCollapsed = false;
let isLoading = false;
let currentFunction = '地图已就绪';

// 图层组管理
const layerGroups = {
    boundaries: L.layerGroup(),
    poi: L.layerGroup(),
    serviceRadius: L.layerGroup(),
    heatmaps: L.layerGroup()
};

// 热力图图层存储
let heatmapLayers = {};

// 底图图层存储
let baseLayers = {};

// 注记图层存储
let annotationLayer = null;

// 加载地图配置
async function loadMapConfig() {
    try {
        console.log('🔄 加载地图配置文件...');
        const response = await fetch('./map-config.json');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        mapConfig = await response.json();
        console.log('✅ 地图配置加载成功:', mapConfig);
        
        // 初始化底图图层
        initBaseLayers();
        
        // 初始化图层选择器
        initLayerSelector();
        
        return mapConfig;
    } catch (error) {
        console.error('❌ 加载地图配置失败:', error);
        
        // 使用备用配置
        mapConfig = getDefaultConfig();
        console.log('🔄 使用备用配置');
        
        initBaseLayers();
        initLayerSelector();
        
        return mapConfig;
    }
}
// 获取默认配置（备用方案）
function getDefaultConfig() {
    return {
        defaultCenter: [37.5, 102.5],
        defaultZoom: 7,
        minZoom: 1,
        maxZoom: 18,
        tileLayers: {
            'osm': {
                name: 'OpenStreetMap',
                url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
                attribution: '© OpenStreetMap contributors',
                maxZoom: 19,
                subdomains: ['a', 'b', 'c'],
                visible: true
            },
            'satellite': {
                name: '卫星影像',
                url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
                attribution: '© Esri',
                maxZoom: 19,
                visible: false
            }
        }
    };
}

// 初始化底图图层
function initBaseLayers() {
    if (!mapConfig || !mapConfig.tileLayers) return;
    
    baseLayers = {};
    
    Object.keys(mapConfig.tileLayers).forEach(layerId => {
        const layerConfig = mapConfig.tileLayers[layerId];
        
        if (layerConfig.type === 'wms') {
            // WMS 图层
            baseLayers[layerId] = {
                name: layerConfig.name,
                layer: L.tileLayer.wms(layerConfig.url, {
                    layers: layerConfig.layers,
                    format: layerConfig.format || 'image/png',
                    transparent: layerConfig.transparent !== false,
                    version: layerConfig.version || '1.1.1',
                    attribution: layerConfig.attribution,
                    maxZoom: layerConfig.maxZoom || 18
                })
            };
        } else {
            // 普通瓦片图层
            const tileLayerOptions = {
                attribution: layerConfig.attribution,
                maxZoom: layerConfig.maxZoom || 18
            };
            
            if (layerConfig.subdomains) {
                tileLayerOptions.subdomains = layerConfig.subdomains;
            }
            
            baseLayers[layerId] = {
                name: layerConfig.name,
                layer: L.tileLayer(layerConfig.url, tileLayerOptions)
            };
        }
        
        // 设置默认图层
        if (layerConfig.visible) {
            currentLayer = layerId;
        }
    });
    
    console.log('✅ 底图图层初始化完成:', Object.keys(baseLayers));
}

// 初始化图层选择器
function initLayerSelector() {
    const layerSelect = document.getElementById('layerSelect');
    if (!layerSelect) return;
    
    // 清空现有选项
    layerSelect.innerHTML = '';
    
    // 添加图层选项
    Object.keys(baseLayers).forEach(layerId => {
        const option = document.createElement('option');
        option.value = layerId;
        option.textContent = baseLayers[layerId].name;
        
        if (layerId === currentLayer) {
            option.selected = true;
        }
        
        layerSelect.appendChild(option);
    });
    
    console.log('✅ 图层选择器初始化完成');
}
// 初始化地图
async function initMap() {
    console.log('🚀 初始化原生 GIS 演示系统');
    
    // 先加载配置
    await loadMapConfig();
    
    // 创建地图实例
    const center = mapConfig ? mapConfig.defaultCenter : [37.5, 102.5];
    const zoom = mapConfig ? mapConfig.defaultZoom : 7;
    
    map = L.map('map', {
        center: center,
        zoom: zoom,
        zoomControl: true,
        minZoom: mapConfig ? mapConfig.minZoom : 1,
        maxZoom: mapConfig ? mapConfig.maxZoom : 18
    });
    
    // 添加默认底图
    if (baseLayers[currentLayer]) {
        baseLayers[currentLayer].layer.addTo(map);
        // 为默认图层添加注记（如果需要）
        addAnnotationIfNeeded(currentLayer);
    }
    
    // 添加图层组到地图
    Object.values(layerGroups).forEach(group => {
        group.addTo(map);
    });
    
    // 绑定地图事件
    bindMapEvents();
    
    // 更新系统信息
    updateSystemInfo();
    
    console.log('✅ 地图初始化完成');
}

// 绑定地图事件
function bindMapEvents() {
    map.on('moveend', updateMapInfo);
    map.on('zoomend', updateMapInfo);
    map.on('click', onMapClick);
}

// 地图点击事件
function onMapClick(e) {
    const lat = e.latlng.lat.toFixed(4);
    const lng = e.latlng.lng.toFixed(4);
    console.log(`点击位置: ${lat}, ${lng}`);
}

// 更新地图信息
function updateMapInfo() {
    const center = map.getCenter();
    const zoom = map.getZoom();
    
    document.getElementById('mapCenter').textContent = 
        `中心: ${center.lat.toFixed(4)}, ${center.lng.toFixed(4)}`;
    document.getElementById('mapZoom').textContent = `缩放: ${zoom}`;
}

// 更新系统信息
function updateSystemInfo() {
    document.getElementById('browserInfo').textContent = 
        `浏览器: ${navigator.userAgent.split(' ').pop() || '未知'}`;
    document.getElementById('systemLanguage').textContent = 
        `语言: ${navigator.language}`;
    document.getElementById('viewportSize').textContent = 
        `视窗: ${window.innerWidth}×${window.innerHeight}`;
}
// ==================== 面板控制 ====================

// 切换主面板显示状态
function toggleMainPanel() {
    const panel = document.getElementById('mainPanel');
    panel.classList.toggle('active');
    
    const isActive = panel.classList.contains('active');
    currentFunction = isActive ? '显示功能面板' : '隐藏功能面板';
    updateCurrentFunction();
    updatePanelStatus();
}

// 切换状态面板
function toggleStatusPanel() {
    const statusPanel = document.getElementById('statusPanel');
    statusPanel.classList.toggle('active');
    
    const isActive = statusPanel.classList.contains('active');
    currentFunction = isActive ? '显示状态面板' : '隐藏状态面板';
    updateCurrentFunction();
}

// 切换快速操作菜单
function toggleQuickActions() {
    const fabMenu = document.getElementById('fabMenu');
    fabMenu.classList.toggle('active');
}

// 更新面板状态显示
function updatePanelStatus() {
    const panel = document.getElementById('mainPanel');
    const isActive = panel.classList.contains('active');
    document.getElementById('panelStatus').textContent = isActive ? '已展开' : '已收起';
}

// 更新当前功能显示
function updateCurrentFunction() {
    document.getElementById('currentFunction').textContent = 
        `当前功能: ${currentFunction}`;
}

// 更新加载状态
function updateLoadingStatus(loading = false) {
    isLoading = loading;
    document.getElementById('loadingStatus').textContent = 
        `加载状态: ${loading ? '加载中' : '就绪'}`;
}

// ==================== 底图切换 ====================

// 切换底图图层
function switchLayer(layerType) {
    if (!baseLayers[layerType]) {
        console.warn('图层不存在:', layerType);
        return;
    }
    
    currentFunction = `切换到: ${baseLayers[layerType].name}`;
    updateCurrentFunction();
    updateLoadingStatus(true);
    
    try {
        // 移除当前图层和注记图层
        if (baseLayers[currentLayer]) {
            map.removeLayer(baseLayers[currentLayer].layer);
        }
        if (annotationLayer) {
            map.removeLayer(annotationLayer);
            annotationLayer = null;
        }
        
        // 添加新图层
        baseLayers[layerType].layer.addTo(map);
        currentLayer = layerType;
        
        // 自动添加注记图层（如果需要）
        addAnnotationIfNeeded(layerType);
        
        // 更新状态显示
        document.getElementById('currentLayer').textContent = 
            `当前图层: ${baseLayers[layerType].name}`;
        
        console.log(`✅ 图层切换成功: ${baseLayers[layerType].name}`);
    } catch (error) {
        console.error('❌ 图层切换失败:', error);
    } finally {
        updateLoadingStatus(false);
    }
}

// 自动添加注记图层
function addAnnotationIfNeeded(layerType) {
    if (!mapConfig || !mapConfig.tileLayers[layerType]) return;
    
    const layerConfig = mapConfig.tileLayers[layerType];
    const layerName = layerConfig.name;
    const layerUrl = layerConfig.url;
    
    // 判断是否需要添加注记（影像图层或天地图矢量）
    const needsAnnotation = layerName.includes('影像') || 
                           layerName.includes('卫星') || 
                           layerName.includes('矢量') ||
                           layerUrl.includes('img_w') ||
                           layerUrl.includes('vec_w') ||
                           layerUrl.includes('style=6');
    
    if (needsAnnotation) {
        console.log(`为图层 ${layerName} 添加注记`);
        
        let annotationUrl = '';
        
        // 根据不同的图层添加对应的注记
        if (layerUrl.includes('tianditu.gov.cn/img_w')) {
            // 天地图影像注记
            annotationUrl = layerUrl.replace('/img_w/', '/cia_w/').replace('LAYER=img', 'LAYER=cia');
        } else if (layerUrl.includes('tianditu.gov.cn/vec_w')) {
            // 天地图矢量注记
            annotationUrl = layerUrl.replace('/vec_w/', '/cva_w/').replace('LAYER=vec', 'LAYER=cva');
        } else if (layerUrl.includes('autonavi.com') && layerUrl.includes('style=6')) {
            // 高德影像注记
            annotationUrl = 'https://webst0{s}.is.autonavi.com/appmaptile?style=8&x={x}&y={y}&z={z}';
        }
        
        if (annotationUrl) {
            const annotationOptions = {
                attribution: layerConfig.attribution,
                maxZoom: layerConfig.maxZoom || 18,
                pane: 'overlayPane' // 确保注记在影像之上
            };
            
            if (layerConfig.subdomains) {
                annotationOptions.subdomains = layerConfig.subdomains;
            }
            
            annotationLayer = L.tileLayer(annotationUrl, annotationOptions);
            annotationLayer.addTo(map);
            
            console.log(`✅ 注记图层添加成功: ${layerName}`);
        }
    }
}
// ==================== 行政边界显示 ====================

// 显示山东省边界
async function showProvinceBoundary() {
    if (isLoading) return;
    
    updateLoadingStatus(true);
    currentFunction = '山东省边界';
    updateCurrentFunction();
    
    try {
        // 清除之前的边界
        layerGroups.boundaries.clearLayers();
        
        // 加载山东省边界数据
        const response = await fetch('./data/sheng.json');
        const geoData = await response.json();
        
        const layer = L.geoJSON(geoData, {
            style: {
                color: '#ff4444',
                weight: 4,
                fillColor: '#ff6666',
                fillOpacity: 0.3,
                dashArray: '10, 5',
                opacity: 1
            },
            onEachFeature: (feature, layer) => {
                const props = feature.properties;
                layer.bindPopup(`
                    <div style="min-width: 200px;">
                        <h4 style="margin: 0 0 10px 0; color: #2c3e50;">${props.name}</h4>
                        <p><strong>行政代码:</strong> ${props.adcode}</p>
                        <p><strong>级别:</strong> ${props.level}</p>
                        <p><strong>下辖数量:</strong> ${props.childrenNum}个地级市</p>
                        <p><strong>类型:</strong> 省级行政区边界</p>
                    </div>
                `);
            }
        });
        
        layerGroups.boundaries.addLayer(layer);
        
        // 调整视图到山东省
        map.fitBounds(layer.getBounds());
        
        console.log('✅ 山东省边界显示成功');
    } catch (error) {
        console.error('❌ 显示山东省边界失败:', error);
        
        // 如果加载失败，使用备用数据
        const fallbackData = {
            "type": "Feature",
            "properties": {
                "name": "山东省",
                "adcode": "370000",
                "level": "省级"
            },
            "geometry": {
                "type": "Polygon",
                "coordinates": [[
                    [114.8, 35.2], [122.7, 35.2], [122.7, 38.5], [114.8, 38.5], [114.8, 35.2]
                ]]
            }
        };
        
        const fallbackLayer = L.geoJSON(fallbackData, {
            style: {
                color: '#ff4444',
                weight: 4,
                fillColor: '#ff6666',
                fillOpacity: 0.3,
                dashArray: '10, 5',
                opacity: 1
            },
            onEachFeature: (feature, layer) => {
                const props = feature.properties;
                layer.bindPopup(`
                    <div style="min-width: 200px;">
                        <h4 style="margin: 0 0 10px 0; color: #2c3e50;">${props.name}</h4>
                        <p><strong>行政代码:</strong> ${props.adcode}</p>
                        <p><strong>级别:</strong> ${props.level}</p>
                        <p><strong>类型:</strong> 省级行政区边界（备用数据）</p>
                    </div>
                `);
            }
        });
        
        layerGroups.boundaries.addLayer(fallbackLayer);
        map.fitBounds(fallbackLayer.getBounds());
        console.log('✅ 使用备用数据显示山东省边界');
    } finally {
        updateLoadingStatus(false);
    }
}
// 显示德州市边界
async function showCityBoundary() {
    if (isLoading) return;
    
    updateLoadingStatus(true);
    currentFunction = '德州市边界';
    updateCurrentFunction();
    
    try {
        layerGroups.boundaries.clearLayers();
        
        // 加载德州市边界数据
        const response = await fetch('./data/shi.json');
        const geoData = await response.json();
        
        const layer = L.geoJSON(geoData, {
            style: {
                color: '#2196f3',
                weight: 4,
                fillColor: '#64b5f6',
                fillOpacity: 0.25,
                dashArray: '8, 3',
                opacity: 1
            },
            onEachFeature: (feature, layer) => {
                const props = feature.properties;
                layer.bindPopup(`
                    <div style="min-width: 200px;">
                        <h4 style="margin: 0 0 10px 0; color: #2c3e50;">${props.name}</h4>
                        <p><strong>行政代码:</strong> ${props.adcode}</p>
                        <p><strong>级别:</strong> ${props.level}</p>
                        <p><strong>下辖数量:</strong> ${props.childrenNum}个区县</p>
                        <p><strong>类型:</strong> 地级市行政区边界</p>
                    </div>
                `);
            }
        });
        
        layerGroups.boundaries.addLayer(layer);
        map.fitBounds(layer.getBounds());
        
        console.log('✅ 德州市边界显示成功');
    } catch (error) {
        console.error('❌ 显示德州市边界失败:', error);
        
        // 如果加载失败，使用备用数据
        const fallbackData = {
            "type": "Feature",
            "properties": {
                "name": "德州市",
                "adcode": "371400",
                "level": "市级"
            },
            "geometry": {
                "type": "Polygon",
                "coordinates": [[
                    [115.5, 36.8], [118.2, 36.8], [118.2, 38.1], [115.5, 38.1], [115.5, 36.8]
                ]]
            }
        };
        
        const fallbackLayer = L.geoJSON(fallbackData, {
            style: {
                color: '#2196f3',
                weight: 4,
                fillColor: '#64b5f6',
                fillOpacity: 0.25,
                dashArray: '8, 3',
                opacity: 1
            },
            onEachFeature: (feature, layer) => {
                const props = feature.properties;
                layer.bindPopup(`
                    <div style="min-width: 200px;">
                        <h4 style="margin: 0 0 10px 0; color: #2c3e50;">${props.name}</h4>
                        <p><strong>行政代码:</strong> ${props.adcode}</p>
                        <p><strong>级别:</strong> ${props.level}</p>
                        <p><strong>类型:</strong> 地级市行政区边界（备用数据）</p>
                    </div>
                `);
            }
        });
        
        layerGroups.boundaries.addLayer(fallbackLayer);
        map.fitBounds(fallbackLayer.getBounds());
        console.log('✅ 使用备用数据显示德州市边界');
    } finally {
        updateLoadingStatus(false);
    }
}
// ==================== POI 统计 ====================

// 显示教育设施POI
async function showEducationPOI() {
    if (isLoading) return;
    
    updateLoadingStatus(true);
    currentFunction = '教育设施POI';
    updateCurrentFunction();
    
    try {
        clearPOILayers();
        
        const educationData = [
            {
                name: "德州学院",
                type: "本科院校",
                address: "德州市德城区大学西路566号",
                students: "约20000人",
                coords: [37.453968, 116.307428]
            },
            {
                name: "德州职业技术学院",
                type: "高职院校",
                address: "德州市德城区大学东路689号",
                students: "约15000人",
                coords: [37.463968, 116.317428]
            },
            {
                name: "德州市第一中学",
                type: "重点高中",
                address: "德州市德城区东风中路761号",
                students: "约3000人",
                coords: [37.443968, 116.297428]
            },
            {
                name: "德州市实验中学",
                type: "重点高中",
                address: "德州市德城区湖滨北大道1016号",
                students: "约2800人",
                coords: [37.473968, 116.327428]
            }
        ];
        
        educationData.forEach(poi => {
            const marker = L.marker(poi.coords).bindPopup(`
                <div style="min-width: 200px;">
                    <h4 style="margin: 0 0 10px 0; color: #2c3e50;">🎓 ${poi.name}</h4>
                    <p><strong>类型:</strong> ${poi.type}</p>
                    <p><strong>地址:</strong> ${poi.address}</p>
                    <p><strong>学生数:</strong> ${poi.students}</p>
                    <p><strong>分类:</strong> 教育设施</p>
                </div>
            `);
            
            layerGroups.poi.addLayer(marker);
        });
        
        flyToDezhou();
        console.log('✅ 教育设施POI显示成功');
    } catch (error) {
        console.error('❌ 显示教育设施POI失败:', error);
    } finally {
        updateLoadingStatus(false);
    }
}

// 显示医疗设施POI
async function showMedicalPOI() {
    if (isLoading) return;
    
    updateLoadingStatus(true);
    currentFunction = '医疗设施POI';
    updateCurrentFunction();
    
    try {
        clearPOILayers();
        
        const medicalData = [
            {
                name: "德州市人民医院",
                type: "三甲医院",
                address: "德州市德城区东方红西路1166号",
                beds: "约1200张",
                coords: [37.453968, 116.297428]
            },
            {
                name: "德州市中医院",
                type: "三甲中医院",
                address: "德州市德城区东风中路1378号",
                beds: "约800张",
                coords: [37.463968, 116.307428]
            },
            {
                name: "德州市妇幼保健院",
                type: "专科医院",
                address: "德州市德城区湖滨北大道567号",
                beds: "约600张",
                coords: [37.443968, 116.317428]
            },
            {
                name: "德州联合医院",
                type: "综合医院",
                address: "德州市德城区天衢中路3877号",
                beds: "约500张",
                coords: [37.473968, 116.327428]
            }
        ];
        
        medicalData.forEach(poi => {
            const marker = L.marker(poi.coords).bindPopup(`
                <div style="min-width: 200px;">
                    <h4 style="margin: 0 0 10px 0; color: #2c3e50;">🏥 ${poi.name}</h4>
                    <p><strong>类型:</strong> ${poi.type}</p>
                    <p><strong>地址:</strong> ${poi.address}</p>
                    <p><strong>床位数:</strong> ${poi.beds}</p>
                    <p><strong>分类:</strong> 医疗设施</p>
                </div>
            `);
            
            layerGroups.poi.addLayer(marker);
        });
        
        flyToDezhou();
        console.log('✅ 医疗设施POI显示成功');
    } catch (error) {
        console.error('❌ 显示医疗设施POI失败:', error);
    } finally {
        updateLoadingStatus(false);
    }
}

// 显示商业设施POI
async function showCommercialPOI() {
    if (isLoading) return;
    
    updateLoadingStatus(true);
    currentFunction = '商业设施POI';
    updateCurrentFunction();
    
    try {
        clearPOILayers();
        
        const commercialData = [
            {
                name: "德州万达广场",
                type: "购物中心",
                address: "德州市德城区东风中路1666号",
                area: "约12万㎡",
                coords: [37.453968, 116.317428]
            },
            {
                name: "德州银座商城",
                type: "百货商场",
                address: "德州市德城区新湖大街1299号",
                area: "约8万㎡",
                coords: [37.463968, 116.307428]
            },
            {
                name: "德州贵和购物中心",
                type: "购物中心",
                address: "德州市德城区湖滨北大道1016号",
                area: "约10万㎡",
                coords: [37.443968, 116.327428]
            },
            {
                name: "德州东方红商业街",
                type: "商业街区",
                address: "德州市德城区东方红西路",
                area: "约5万㎡",
                coords: [37.473968, 116.297428]
            }
        ];
        
        commercialData.forEach(poi => {
            const marker = L.marker(poi.coords).bindPopup(`
                <div style="min-width: 200px;">
                    <h4 style="margin: 0 0 10px 0; color: #2c3e50;">🏬 ${poi.name}</h4>
                    <p><strong>类型:</strong> ${poi.type}</p>
                    <p><strong>地址:</strong> ${poi.address}</p>
                    <p><strong>面积:</strong> ${poi.area}</p>
                    <p><strong>分类:</strong> 商业设施</p>
                </div>
            `);
            
            layerGroups.poi.addLayer(marker);
        });
        
        flyToDezhou();
        console.log('✅ 商业设施POI显示成功');
    } catch (error) {
        console.error('❌ 显示商业设施POI失败:', error);
    } finally {
        updateLoadingStatus(false);
    }
}

// 显示旅游景点POI
async function showTourismPOI() {
    if (isLoading) return;
    
    updateLoadingStatus(true);
    currentFunction = '旅游景点POI';
    updateCurrentFunction();
    
    try {
        clearPOILayers();
        
        const tourismData = [
            {
                name: "德州扒鸡文化博物馆",
                type: "博物馆",
                address: "德州市德城区三八东路1666号",
                level: "3A级景区",
                coords: [37.453968, 116.307428]
            },
            {
                name: "德州董子园",
                type: "文化公园",
                address: "德州市德城区东方红西路董子园",
                level: "4A级景区",
                coords: [37.463968, 116.317428]
            },
            {
                name: "德州苏禄王墓",
                type: "历史遗迹",
                address: "德州市德城区北郊苏禄王墓",
                level: "全国重点文物保护单位",
                coords: [37.473968, 116.327428]
            },
            {
                name: "德州太阳谷",
                type: "科技园区",
                address: "德州市德城区太阳谷大道1号",
                level: "4A级景区",
                coords: [37.443968, 116.297428]
            }
        ];
        
        tourismData.forEach(poi => {
            const marker = L.marker(poi.coords).bindPopup(`
                <div style="min-width: 200px;">
                    <h4 style="margin: 0 0 10px 0; color: #2c3e50;">🏛️ ${poi.name}</h4>
                    <p><strong>类型:</strong> ${poi.type}</p>
                    <p><strong>地址:</strong> ${poi.address}</p>
                    <p><strong>级别:</strong> ${poi.level}</p>
                    <p><strong>分类:</strong> 旅游景点</p>
                </div>
            `);
            
            layerGroups.poi.addLayer(marker);
        });
        
        flyToDezhou();
        console.log('✅ 旅游景点POI显示成功');
    } catch (error) {
        console.error('❌ 显示旅游景点POI失败:', error);
    } finally {
        updateLoadingStatus(false);
    }
}

// 清除所有POI
function clearAllPOI() {
    currentFunction = '清除POI数据';
    updateCurrentFunction();
    
    clearPOILayers();
    console.log('✅ 所有POI数据已清除');
}

// ==================== 服务半径分析 ====================

// 医院服务半径分析
async function analyzeHospitalRadius() {
    if (isLoading) return;
    
    updateLoadingStatus(true);
    currentFunction = '医院服务半径分析';
    updateCurrentFunction();
    
    try {
        clearServiceRadius();
        
        const hospitals = [
            { name: "德州市人民医院", coords: [37.453968, 116.297428], radius: 5000 },
            { name: "德州市中医院", coords: [37.463968, 116.307428], radius: 4000 },
            { name: "德州市妇幼保健院", coords: [37.443968, 116.317428], radius: 4000 },
            { name: "德州联合医院", coords: [37.473968, 116.327428], radius: 3000 }
        ];
        
        hospitals.forEach((hospital, index) => {
            const colors = ['#ff5722', '#e91e63', '#9c27b0', '#673ab7'];
            const color = colors[index % colors.length];
            
            // 绘制服务半径圆圈
            const circle = L.circle(hospital.coords, {
                color: color,
                fillColor: color,
                fillOpacity: 0.15,
                weight: 2,
                radius: hospital.radius,
                dashArray: '5, 5'
            });
            
            layerGroups.serviceRadius.addLayer(circle);
            
            // 添加医院标记
            const marker = L.marker(hospital.coords).bindPopup(`
                <div style="min-width: 180px;">
                    <h4 style="margin: 0 0 8px 0; color: #d32f2f;">🏥 ${hospital.name}</h4>
                    <p><strong>服务半径:</strong> ${hospital.radius/1000}公里</p>
                    <p><strong>覆盖范围:</strong> 约${Math.round(Math.PI * Math.pow(hospital.radius/1000, 2))}平方公里</p>
                    <p><strong>说明:</strong> 医院标准服务半径</p>
                </div>
            `);
            
            layerGroups.serviceRadius.addLayer(marker);
        });
        
        flyToDezhou();
        console.log('✅ 医院服务半径分析完成');
    } catch (error) {
        console.error('❌ 医院服务半径分析失败:', error);
    } finally {
        updateLoadingStatus(false);
    }
}

// 学校服务半径分析
async function analyzeSchoolRadius() {
    if (isLoading) return;
    
    updateLoadingStatus(true);
    currentFunction = '学校服务半径分析';
    updateCurrentFunction();
    
    try {
        clearServiceRadius();
        
        const schools = [
            { name: "德州学院", coords: [37.453968, 116.307428], radius: 3000 },
            { name: "德州职业技术学院", coords: [37.463968, 116.317428], radius: 2500 },
            { name: "德州市第一中学", coords: [37.443968, 116.297428], radius: 2500 },
            { name: "德州市实验中学", coords: [37.473968, 116.327428], radius: 2000 }
        ];
        
        schools.forEach((school, index) => {
            const colors = ['#2196f3', '#03a9f4', '#00bcd4', '#009688'];
            const color = colors[index % colors.length];
            
            const circle = L.circle(school.coords, {
                color: color,
                fillColor: color,
                fillOpacity: 0.12,
                weight: 2,
                radius: school.radius,
                dashArray: '8, 4'
            });
            
            layerGroups.serviceRadius.addLayer(circle);
            
            const marker = L.marker(school.coords).bindPopup(`
                <div style="min-width: 180px;">
                    <h4 style="margin: 0 0 8px 0; color: #1976d2;">🎓 ${school.name}</h4>
                    <p><strong>服务半径:</strong> ${school.radius/1000}公里</p>
                    <p><strong>覆盖范围:</strong> 约${Math.round(Math.PI * Math.pow(school.radius/1000, 2))}平方公里</p>
                    <p><strong>说明:</strong> 学校学生生活服务半径</p>
                </div>
            `);
            
            layerGroups.serviceRadius.addLayer(marker);
        });
        
        flyToDezhou();
        console.log('✅ 学校服务半径分析完成');
    } catch (error) {
        console.error('❌ 学校服务半径分析失败:', error);
    } finally {
        updateLoadingStatus(false);
    }
}

// 商圈服务半径分析
async function analyzeShoppingRadius() {
    if (isLoading) return;
    
    updateLoadingStatus(true);
    currentFunction = '商圈服务半径分析';
    updateCurrentFunction();
    
    try {
        clearServiceRadius();
        
        const shoppingCenters = [
            { name: "德州万达广场", coords: [37.453968, 116.317428], radius: 2000 },
            { name: "德州银座商城", coords: [37.463968, 116.307428], radius: 1800 },
            { name: "德州贵和购物中心", coords: [37.443968, 116.327428], radius: 1500 },
            { name: "德州东方红商业街", coords: [37.473968, 116.297428], radius: 1200 }
        ];
        
        shoppingCenters.forEach((center, index) => {
            const colors = ['#ff9800', '#ffc107', '#ffeb3b', '#cddc39'];
            const color = colors[index % colors.length];
            
            const circle = L.circle(center.coords, {
                color: color,
                fillColor: color,
                fillOpacity: 0.18,
                weight: 3,
                radius: center.radius,
                dashArray: '10, 5'
            });
            
            layerGroups.serviceRadius.addLayer(circle);
            
            const marker = L.marker(center.coords).bindPopup(`
                <div style="min-width: 180px;">
                    <h4 style="margin: 0 0 8px 0; color: #f57c00;">🏬 ${center.name}</h4>
                    <p><strong>服务半径:</strong> ${center.radius/1000}公里</p>
                    <p><strong>覆盖范围:</strong> 约${Math.round(Math.PI * Math.pow(center.radius/1000, 2))}平方公里</p>
                    <p><strong>说明:</strong> 商业中心主要客流辐射范围</p>
                </div>
            `);
            
            layerGroups.serviceRadius.addLayer(marker);
        });
        
        flyToDezhou();
        console.log('✅ 商圈服务半径分析完成');
    } catch (error) {
        console.error('❌ 商圈服务半径分析失败:', error);
    } finally {
        updateLoadingStatus(false);
    }
}

// 清除服务半径分析
function clearServiceRadius() {
    currentFunction = '清除服务半径分析';
    updateCurrentFunction();
    
    layerGroups.serviceRadius.clearLayers();
    console.log('✅ 服务半径分析已清除');
}

// ==================== 热力图功能 ====================

// 显示人口热力图
async function showPopulationHeatmap() {
    if (isLoading) return;
    
    updateLoadingStatus(true);
    currentFunction = '人口热力图';
    updateCurrentFunction();
    
    try {
        clearHeatmap();
        
        // 德州市人口密度数据点 [lat, lng, intensity]
        const populationHeatData = [
            [37.453968, 116.307428, 0.9], // 德城区中心
            [37.463968, 116.317428, 0.8], // 德城区东部
            [37.443968, 116.297428, 0.85], // 德城区西部
            [37.473968, 116.327428, 0.7], // 德城区北部
            [37.433968, 116.287428, 0.65], // 德城区南部
            [37.483968, 116.337428, 0.75], // 德城区东北
            [37.423968, 116.277428, 0.7], // 德城区西南
            [37.493968, 116.347428, 0.6], // 德城区外围
            [37.413968, 116.267428, 0.55], // 德城区外围
            [37.503968, 116.357428, 0.5], // 德城区外围
            // 添加更多密集的数据点
            [37.458968, 116.312428, 0.8], [37.448968, 116.302428, 0.75],
            [37.468968, 116.322428, 0.7], [37.438968, 116.292428, 0.65],
            [37.478968, 116.332428, 0.75], [37.428968, 116.282428, 0.7],
            [37.488968, 116.342428, 0.65], [37.418968, 116.272428, 0.6],
            [37.463968, 116.307428, 0.8], [37.453968, 116.297428, 0.7],
            [37.473968, 116.317428, 0.75], [37.443968, 116.287428, 0.65]
        ];
        
        // 创建热力图图层
        const heatLayer = L.heatLayer(populationHeatData, {
            radius: 35,
            blur: 15,
            maxZoom: 17,
            max: 1.0,
            minOpacity: 0.6,
            gradient: {
                0.0: '#000080',  // 深蓝色
                0.2: '#0000ff',  // 蓝色
                0.4: '#00ffff',  // 青色
                0.6: '#00ff00',  // 绿色
                0.8: '#ffff00',  // 黄色
                1.0: '#ff0000'   // 红色
            }
        });
        
        heatmapLayers['population'] = heatLayer;
        layerGroups.heatmaps.addLayer(heatLayer);
        
        flyToDezhou();
        console.log('✅ 人口热力图显示完成');
    } catch (error) {
        console.error('❌ 显示人口热力图失败:', error);
    } finally {
        updateLoadingStatus(false);
    }
}

// 显示交通热力图
async function showTrafficHeatmap() {
    if (isLoading) return;
    
    updateLoadingStatus(true);
    currentFunction = '交通热力图';
    updateCurrentFunction();
    
    try {
        clearHeatmap();
        
        // 德州市交通流量数据点 [lat, lng, intensity]
        const trafficHeatData = [
            [37.453968, 116.307428, 0.95], // 市中心主干道
            [37.463968, 116.317428, 0.9], // 东风路
            [37.443968, 116.297428, 0.85], // 解放路
            [37.473968, 116.327428, 0.8], // 湖滨路
            [37.433968, 116.287428, 0.75], // 天衢路
            [37.483968, 116.337428, 0.7], // 大学路
            [37.423968, 116.277428, 0.65], // 三八路
            [37.493968, 116.347428, 0.6], // 外环路
            [37.413968, 116.267428, 0.55], // 外围道路
            [37.503968, 116.357428, 0.4], // 外围道路
            // 主要道路交通流量点
            [37.458968, 116.312428, 0.9], [37.448968, 116.302428, 0.85],
            [37.468968, 116.322428, 0.8], [37.438968, 116.292428, 0.75],
            [37.478968, 116.332428, 0.85], [37.428968, 116.282428, 0.8],
            [37.488968, 116.342428, 0.75], [37.418968, 116.272428, 0.7],
            [37.463968, 116.307428, 0.85], [37.453968, 116.297428, 0.8],
            [37.473968, 116.317428, 0.75], [37.443968, 116.287428, 0.7]
        ];
        
        const heatLayer = L.heatLayer(trafficHeatData, {
            radius: 30,
            blur: 12,
            maxZoom: 17,
            max: 1.0,
            minOpacity: 0.5,
            gradient: {
                0.0: '#000080',  // 深蓝色
                0.3: '#0080ff',  // 蓝色
                0.5: '#00ff80',  // 青绿色
                0.7: '#ffff00',  // 黄色
                0.9: '#ff8000',  // 橙色
                1.0: '#ff0000'   // 红色
            }
        });
        
        heatmapLayers['traffic'] = heatLayer;
        layerGroups.heatmaps.addLayer(heatLayer);
        
        flyToDezhou();
        console.log('✅ 交通热力图显示完成');
    } catch (error) {
        console.error('❌ 显示交通热力图失败:', error);
    } finally {
        updateLoadingStatus(false);
    }
}

// 显示商业热力图
async function showCommercialHeatmap() {
    if (isLoading) return;
    
    updateLoadingStatus(true);
    currentFunction = '商业热力图';
    updateCurrentFunction();
    
    try {
        clearHeatmap();
        
        // 德州市商业活跃度数据点 [lat, lng, intensity]
        const commercialHeatData = [
            [37.453968, 116.317428, 0.95], // 万达广场商圈
            [37.463968, 116.307428, 0.9], // 银座商圈
            [37.443968, 116.327428, 0.85], // 贵和商圈
            [37.473968, 116.297428, 0.8], // 东方红商业街
            [37.433968, 116.287428, 0.7], // 三八路商业区
            [37.483968, 116.337428, 0.65], // 大学路商业区
            [37.423968, 116.277428, 0.6], // 天衢路商业区
            [37.493968, 116.347428, 0.55], // 外围商业点
            [37.413968, 116.267428, 0.5], // 外围商业点
            [37.503968, 116.357428, 0.4], // 外围商业点
            // 商业密集区域
            [37.458968, 116.322428, 0.9], [37.448968, 116.312428, 0.85],
            [37.468968, 116.332428, 0.8], [37.438968, 116.302428, 0.75],
            [37.478968, 116.342428, 0.85], [37.428968, 116.292428, 0.8],
            [37.488968, 116.352428, 0.75], [37.418968, 116.282428, 0.7],
            [37.463968, 116.317428, 0.8], [37.453968, 116.307428, 0.75],
            [37.473968, 116.327428, 0.8], [37.443968, 116.297428, 0.65]
        ];
        
        const heatLayer = L.heatLayer(commercialHeatData, {
            radius: 32,
            blur: 15,
            maxZoom: 17,
            max: 1.0,
            minOpacity: 0.5,
            gradient: {
                0.0: '#800080',  // 紫色
                0.2: '#ff0080',  // 品红色
                0.4: '#ff4000',  // 橙红色
                0.6: '#ff8000',  // 橙色
                0.8: '#ffff00',  // 黄色
                1.0: '#ffffff'   // 白色（最高强度）
            }
        });
        
        heatmapLayers['commercial'] = heatLayer;
        layerGroups.heatmaps.addLayer(heatLayer);
        
        flyToDezhou();
        console.log('✅ 商业热力图显示完成');
    } catch (error) {
        console.error('❌ 显示商业热力图失败:', error);
    } finally {
        updateLoadingStatus(false);
    }
}

// 清除热力图
function clearHeatmap() {
    currentFunction = '清除热力图';
    updateCurrentFunction();
    
    layerGroups.heatmaps.clearLayers();
    
    // 清除热力图图层存储
    Object.keys(heatmapLayers).forEach(key => {
        delete heatmapLayers[key];
    });
    
    console.log('✅ 热力图已清除');
}

// ==================== 系统操作 ====================

// 重置视图
function resetView() {
    currentFunction = '重置视图';
    updateCurrentFunction();
    
    try {
        // 重置到初始位置和缩放级别
        const center = mapConfig ? mapConfig.defaultCenter : [37.5, 102.5];
        const zoom = mapConfig ? mapConfig.defaultZoom : 7;
        
        map.setView(center, zoom);
        console.log('✅ 视图已重置');
    } catch (error) {
        console.error('❌ 重置视图失败:', error);
    }
}

// 清除所有图层和绘制
function clearAll() {
    currentFunction = '清除所有';
    updateCurrentFunction();
    
    // 清除所有功能图层
    Object.values(layerGroups).forEach(group => {
        group.clearLayers();
    });
    
    // 清除热力图图层存储
    Object.keys(heatmapLayers).forEach(key => {
        delete heatmapLayers[key];
    });
    
    console.log('✅ 已清除所有内容');
}

// 导出地图数据
function exportMapData() {
    currentFunction = '导出地图数据';
    updateCurrentFunction();
    
    try {
        const center = map.getCenter();
        const mapData = {
            timestamp: new Date().toISOString(),
            mapCenter: [center.lat, center.lng],
            mapZoom: map.getZoom(),
            currentFunction: currentFunction,
            currentLayer: currentLayer,
            systemInfo: {
                userAgent: navigator.userAgent,
                language: navigator.language,
                platform: navigator.platform,
                screenResolution: `${screen.width}x${screen.height}`,
                viewportSize: `${window.innerWidth}x${window.innerHeight}`
            },
            mapBounds: map.getBounds(),
            layerInfo: {
                currentLayer: currentLayer,
                availableLayers: Object.keys(baseLayers)
            },
            panelStatus: {
                collapsed: isPanelCollapsed,
                statusPanelVisible: document.getElementById('statusPanel').style.display !== 'none'
            }
        };
        
        // 创建下载链接
        const dataStr = JSON.stringify(mapData, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        
        // 创建下载链接并触发下载
        const link = document.createElement('a');
        link.href = url;
        link.download = `gis-map-data-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        console.log('✅ 地图数据导出成功');
    } catch (error) {
        console.error('❌ 导出地图数据失败:', error);
    }
}

// ==================== 辅助函数 ====================

// 清除POI图层
function clearPOILayers() {
    layerGroups.poi.clearLayers();
}

// 飞行到德州市
function flyToDezhou() {
    map.flyTo([37.453968, 116.307428], 12, {
        animate: true,
        duration: 1.5
    });
}

// ==================== 页面加载完成后初始化 ====================

// 页面加载完成后初始化地图
document.addEventListener('DOMContentLoaded', function() {
    initMap();
    
    // 绑定图层选择器事件
    const layerSelect = document.getElementById('layerSelect');
    if (layerSelect) {
        layerSelect.addEventListener('change', function(e) {
            switchLayer(e.target.value);
        });
    }
    
    // 绑定窗口大小变化事件
    window.addEventListener('resize', function() {
        updateSystemInfo();
        // 地图容器大小调整
        if (map) {
            setTimeout(() => {
                map.invalidateSize();
            }, 100);
        }
    });
    
    // 初始化状态显示
    updatePanelStatus();
    updateCurrentFunction();
    updateLoadingStatus(false);
    updateSystemInfo();
    
    console.log('✅ 页面初始化完成');
    console.log('🎯 支持的功能:');
    console.log('   - 底图切换 (多种地图服务)');
    console.log('   - 行政边界 (省市边界显示)');
    console.log('   - POI统计 (教育、医疗、商业、旅游)');
    console.log('   - 服务半径分析 (医院、学校、商圈覆盖)');
    console.log('   - 热力图 (人口、交通、商业密度)');
    console.log('   - 系统操作 (重置、清空、导出)');
});