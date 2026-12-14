package com.luma.user.biz;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;
import org.springframework.context.annotation.ComponentScan;

@SpringBootApplication
@MapperScan("com.luma.user.biz.domain.mapper")
@EnableFeignClients(basePackages = "com.luma")
@ComponentScan({"com.luma.user.biz", "com.luma.count"}) //  多模块扫描
public class LumaUserBizApplication {

    public static void main(String[] args) {
        SpringApplication.run(LumaUserBizApplication.class, args);
    }

}
