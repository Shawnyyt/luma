package com.luma.recommend.biz;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;

/**
 * @author: 犬小哈
 * @version: v1.0.0
 * @description: 推荐服务启动类
 **/
@SpringBootApplication
@MapperScan("com.luma.recommend.biz.domain.mapper")
@EnableFeignClients(basePackages = "com.luma")
public class LumaRecommendBizApplication {

    public static void main(String[] args) {
        SpringApplication.run(LumaRecommendBizApplication.class, args);
    }

}
