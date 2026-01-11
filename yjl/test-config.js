// 测试配置文件的简单脚本
// 在浏览器控制台中运行

async function testMapConfig() {
    try {
        console.log('🧪 测试地图配置文件...');
        
        const response = await fetch('./map-config.json');
        const config = await response.json();
        
        console.log('✅ 配置文件加载成功');
        console.log('📊 配置统计:');
        console.log(`  - 默认中心: [${config.defaultCenter.join(', ')}]`);
        console.log(`  - 默认缩放: ${config.defaultZoom}`);
        console.log(`  - 图层数量: ${Object.keys(config.tileLayers).length}`);
        
        console.log('🗺️ 可用图层:');
        Object.keys(config.tileLayers).forEach(layerId => {
            const layer = config.tileLayers[layerId];
            const status = layer.visible ? '✅ 默认' : '⚪ 可选';
            const type = layer.type === 'wms' ? '[WMS]' : '[瓦片]';
            console.log(`  ${status} ${type} ${layer.name} (${layerId})`);
        });
        
        return config;
    } catch (error) {
        console.error('❌ 配置文件测试失败:', error);
        return null;
    }
}

// 如果在浏览器环境中，自动运行测试
if (typeof window !== 'undefined') {
    testMapConfig();
}