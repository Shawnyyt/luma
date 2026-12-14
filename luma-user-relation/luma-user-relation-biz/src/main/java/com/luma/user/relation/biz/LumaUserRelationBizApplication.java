package com.luma.user.relation.biz;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;

@SpringBootApplication
@MapperScan("com.luma.user.relation.biz.domain.mapper")
@EnableFeignClients(basePackages = "com.luma")
public class LumaUserRelationBizApplication {

    public static void main(String[] args) {
        SpringApplication.run(LumaUserRelationBizApplication.class, args);
    }

}
