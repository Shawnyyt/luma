package com.luma.data.align;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;

@SpringBootApplication
@MapperScan("com.luma.data.align.domain.mapper")
@EnableFeignClients(basePackages = "com.luma")
public class LumaDataAlignApplication {

    public static void main(String[] args) {
        SpringApplication.run(LumaDataAlignApplication.class, args);
    }

}
